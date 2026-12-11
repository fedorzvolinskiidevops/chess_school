package puzzle

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/corentings/chess/v2"
)

const (
	statusSolved     = "solved"
	statusFailed     = "failed"
	statusInProgress = "in_progress"

	lichessPuzzleAPI = "https://lichess.org/api/puzzle/"
	lichessTimeout   = 10 * time.Second
)

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

type MoveCheck struct {
	Status   string `json:"status"`
	Correct  bool   `json:"correct"`
	Expected string `json:"expected,omitempty"`
	Opponent string `json:"opponent,omitempty"`
}

func newGame(fen string) (*chess.Game, error) {
	option, err := chess.FEN(fen)
	if err != nil {
		return nil, fmt.Errorf("%w: invalid FEN", ErrValidation)
	}
	return chess.NewGame(option), nil
}

func validatePuzzle(p Puzzle) error {
	if p.Title == "" {
		return fmt.Errorf("%w: title is required", ErrValidation)
	}
	if p.Theme == "" {
		return fmt.Errorf("%w: theme is required", ErrValidation)
	}
	if p.Difficulty < 1 || p.Difficulty > 10 {
		return fmt.Errorf("%w: difficulty must be between 1 and 10", ErrValidation)
	}
	if len(p.Solution) == 0 {
		return fmt.Errorf("%w: solution must contain at least one move", ErrValidation)
	}
	if len(p.OpponentMoves) > len(p.Solution) {
		return fmt.Errorf("%w: too many opponent moves", ErrValidation)
	}
	g, err := newGame(p.FEN)
	if err != nil {
		return err
	}
	for i, m := range p.Solution {
		if err := g.PushNotationMove(m, chess.UCINotation{}, nil); err != nil {
			return fmt.Errorf("%w: solution move %d is invalid", ErrValidation, i+1)
		}
		opIdx := i
		if opIdx < len(p.OpponentMoves) && i < len(p.Solution)-1 {
			if err := g.PushNotationMove(p.OpponentMoves[opIdx], chess.UCINotation{}, nil); err != nil {
				return fmt.Errorf("%w: opponent move %d is invalid", ErrValidation, opIdx+1)
			}
		}
	}
	return nil
}

func (s *Service) CreatePuzzle(ctx context.Context, createdBy string, p Puzzle) (Puzzle, error) {
	if err := validatePuzzle(p); err != nil {
		return Puzzle{}, err
	}
	if p.SetID != "" {
		if _, err := s.repo.SetByID(ctx, p.SetID); err != nil {
			return Puzzle{}, err
		}
	}
	p.CreatedBy = createdBy
	return s.repo.CreatePuzzle(ctx, p)
}

func (s *Service) UpdatePuzzle(ctx context.Context, id string, p Puzzle) (Puzzle, error) {
	if err := validatePuzzle(p); err != nil {
		return Puzzle{}, err
	}
	if p.SetID != "" {
		if _, err := s.repo.SetByID(ctx, p.SetID); err != nil {
			return Puzzle{}, err
		}
	}
	return s.repo.UpdatePuzzle(ctx, id, p)
}

func (s *Service) DeletePuzzle(ctx context.Context, id string) error {
	return s.repo.DeletePuzzle(ctx, id)
}

func (s *Service) ListPuzzles(ctx context.Context, f Filters) ([]Puzzle, error) {
	return s.repo.ListPuzzles(ctx, f)
}

func (s *Service) Puzzle(ctx context.Context, id string) (Puzzle, error) {
	return s.repo.PuzzleByID(ctx, id)
}

func (s *Service) CheckMoves(ctx context.Context, id string, moves []string) (MoveCheck, error) {
	p, err := s.repo.PuzzleByID(ctx, id)
	if err != nil {
		return MoveCheck{}, err
	}
	return checkLine(p.FEN, p.Solution, p.OpponentMoves, moves)
}

func (s *Service) SubmitAttempt(ctx context.Context, id, userID string, moves []string) (MoveCheck, Attempt, error) {
	p, err := s.repo.PuzzleByID(ctx, id)
	if err != nil {
		return MoveCheck{}, Attempt{}, err
	}
	res, err := checkLine(p.FEN, p.Solution, p.OpponentMoves, moves)
	if err != nil {
		return MoveCheck{}, Attempt{}, err
	}
	if res.Status == statusInProgress {
		return res, Attempt{}, nil
	}
	attempt, err := s.repo.CreateAttempt(ctx, id, userID, moves, res.Status)
	if err != nil {
		return MoveCheck{}, Attempt{}, err
	}
	return res, attempt, nil
}

func (s *Service) MyStats(ctx context.Context, userID string) (Stats, error) {
	return s.repo.StatsByUser(ctx, userID)
}

// checkLine validates the user's moves. solution contains only the
// user's moves; opponent[i] is the reply played after the user's move i
// (except after the final one), so the client just keeps sending user
// moves while the board replays the opponent replies.
func checkLine(fen string, solution, opponent, moves []string) (MoveCheck, error) {
	g, err := newGame(fen)
	if err != nil {
		return MoveCheck{}, err
	}
	uci := chess.UCINotation{}
	opponentReply := ""
	for userIndex, m := range moves {
		if userIndex >= len(solution) {
			return MoveCheck{Status: statusFailed, Correct: false}, nil
		}
		sol := solution[userIndex]
		var userMove *chess.Move
		for _, vm := range g.ValidMoves() {
			if uci.Encode(g.Position(), &vm) == m {
				userMove = &vm
				break
			}
		}
		if userMove == nil {
			return MoveCheck{}, fmt.Errorf("%w: move %d is not a legal move", ErrValidation, userIndex+1)
		}
		if sol != m {
			return MoveCheck{Status: statusFailed, Correct: false, Expected: sol}, nil
		}
		if err := g.Move(userMove, nil); err != nil {
			return MoveCheck{}, fmt.Errorf("%w: move %d is not a legal move", ErrValidation, userIndex+1)
		}
		if userIndex < len(solution)-1 && userIndex < len(opponent) {
			if err := g.PushNotationMove(opponent[userIndex], chess.UCINotation{}, nil); err != nil {
				return MoveCheck{}, fmt.Errorf("%w: opponent move %d is invalid", ErrValidation, userIndex+1)
			}
			opponentReply = opponent[userIndex]
		}
	}
	if len(moves) >= len(solution) {
		return MoveCheck{Status: statusSolved, Correct: true}, nil
	}
	return MoveCheck{Status: statusInProgress, Correct: true, Opponent: opponentReply}, nil
}

// --- sets ---

func (s *Service) CreateSet(ctx context.Context, createdBy string, x Set) (Set, error) {
	if x.Title == "" {
		return Set{}, fmt.Errorf("%w: title is required", ErrValidation)
	}
	x.CreatedBy = createdBy
	return s.repo.CreateSet(ctx, x)
}

func (s *Service) UpdateSet(ctx context.Context, id string, x Set) (Set, error) {
	if x.Title == "" {
		return Set{}, fmt.Errorf("%w: title is required", ErrValidation)
	}
	return s.repo.UpdateSet(ctx, id, x)
}

func (s *Service) DeleteSet(ctx context.Context, id string) error {
	return s.repo.DeleteSet(ctx, id)
}

func (s *Service) ListSets(ctx context.Context) ([]SetWithStats, error) {
	return s.repo.ListSets(ctx)
}

func (s *Service) Set(ctx context.Context, id string) (Set, error) {
	return s.repo.SetByID(ctx, id)
}

func (s *Service) SetProgress(ctx context.Context, userID string) ([]SetProgress, error) {
	return s.repo.SetProgressByUser(ctx, userID)
}

func (s *Service) AssignPuzzle(ctx context.Context, puzzleID, setID string) error {
	if setID != "" {
		if _, err := s.repo.SetByID(ctx, setID); err != nil {
			return err
		}
	}
	return s.repo.SetPuzzleSet(ctx, puzzleID, setID)
}

// --- Lichess import ---

type lichessPuzzleResponse struct {
	Game struct {
		PGN string `json:"pgn"`
	} `json:"game"`
	Puzzle struct {
		InitialPly int      `json:"initialPly"`
		Solution   []string `json:"solution"`
	} `json:"puzzle"`
}

func (s *Service) ImportLichess(ctx context.Context, createdBy, puzzleURL, title, setID string) (Puzzle, error) {
	id, err := lichessIDFromURL(puzzleURL)
	if err != nil {
		return Puzzle{}, err
	}
	fen, uci, err := s.fetchLichess(ctx, id)
	if err != nil {
		return Puzzle{}, err
	}
	if title == "" {
		title = "Lichess " + id
	}
	// lichess line: [user, opponent, user, opponent, ..., user]
	var userMoves, opponentMoves []string
	for i, m := range uci {
		if i%2 == 0 {
			userMoves = append(userMoves, m)
		} else {
			opponentMoves = append(opponentMoves, m)
		}
	}
	p := Puzzle{
		Title:         title,
		FEN:           fen,
		Solution:      userMoves,
		OpponentMoves: opponentMoves,
		Theme:         "lichess",
		Difficulty:    5,
		SetID:         setID,
		CreatedBy:     createdBy,
	}
	if setID != "" {
		if _, err := s.repo.SetByID(ctx, setID); err != nil {
			return Puzzle{}, err
		}
	}
	return s.repo.CreatePuzzle(ctx, p)
}

func lichessIDFromURL(raw string) (string, error) {
	const marker = "/training/"
	idx := strings.Index(raw, marker)
	if idx < 0 {
		return "", fmt.Errorf("%w: URL must look like https://lichess.org/training/<id>", ErrValidation)
	}
	id := strings.TrimSpace(raw[idx+len(marker):])
	if cut := strings.IndexAny(id, "/?#"); cut >= 0 {
		id = id[:cut]
	}
	if id == "" {
		return "", fmt.Errorf("%w: empty Lichess puzzle id", ErrValidation)
	}
	return id, nil
}

func (s *Service) fetchLichess(ctx context.Context, id string) (string, []string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, lichessPuzzleAPI+id, nil)
	if err != nil {
		return "", nil, fmt.Errorf("%w: bad request", ErrValidation)
	}
	client := &http.Client{Timeout: lichessTimeout}
	resp, err := client.Do(req)
	if err != nil {
		return "", nil, fmt.Errorf("lichess request failed: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return "", nil, fmt.Errorf("%w: lichess puzzle not found", ErrNotFound)
	}
	if resp.StatusCode != http.StatusOK {
		return "", nil, fmt.Errorf("lichess returned status %d", resp.StatusCode)
	}
	var data lichessPuzzleResponse
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		return "", nil, fmt.Errorf("lichess response decode failed: %w", err)
	}
	return lichessToFENAndUCI(data.Game.PGN, data.Puzzle.InitialPly, data.Puzzle.Solution)
}

// lichessToFENAndUCI replays the game PGN up to initialPly half-moves,
// returns the FEN at that point and the lichess solution (UCI) as is.
func lichessToFENAndUCI(pgnData string, initialPly int, solution []string) (string, []string, error) {
	// the puzzle API returns a bare movetext without tags; the PGN parser
	// needs a complete game, so wrap it in minimal headers
	wrapped := "[Event \"Lichess puzzle\"]\n[Site \"lichess.org\"]\n[Result \"*\"]\n\n" + pgnData + " *\n"
	option, err := chess.PGN(strings.NewReader(wrapped))
	if err != nil {
		return "", nil, fmt.Errorf("%w: bad lichess PGN", ErrValidation)
	}
	game := chess.NewGame(option)
	// after PGN load the cursor is at the end of the main line; rewind to start
	for game.GoBack() {
	}
	for i := 0; i < initialPly; i++ {
		if !game.GoForward() {
			return "", nil, fmt.Errorf("%w: initialPly out of range", ErrValidation)
		}
	}
	return game.FEN(), solution, nil
}
