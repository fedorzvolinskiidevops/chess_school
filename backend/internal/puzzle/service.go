package puzzle

import (
	"context"
	"fmt"

	"github.com/corentings/chess/v2"
)

const (
	statusSolved     = "solved"
	statusFailed     = "failed"
	statusInProgress = "in_progress"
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
	g, err := newGame(p.FEN)
	if err != nil {
		return err
	}
	for i, m := range p.Solution {
		if err := g.PushNotationMove(m, chess.UCINotation{}, nil); err != nil {
			return fmt.Errorf("%w: solution move %d is invalid", ErrValidation, i+1)
		}
	}
	return nil
}

func (s *Service) CreatePuzzle(ctx context.Context, createdBy string, p Puzzle) (Puzzle, error) {
	if err := validatePuzzle(p); err != nil {
		return Puzzle{}, err
	}
	p.CreatedBy = createdBy
	return s.repo.CreatePuzzle(ctx, p)
}

func (s *Service) UpdatePuzzle(ctx context.Context, id string, p Puzzle) (Puzzle, error) {
	if err := validatePuzzle(p); err != nil {
		return Puzzle{}, err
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
	return checkLine(p.FEN, p.Solution, moves)
}

func (s *Service) SubmitAttempt(ctx context.Context, id, userID string, moves []string) (MoveCheck, Attempt, error) {
	p, err := s.repo.PuzzleByID(ctx, id)
	if err != nil {
		return MoveCheck{}, Attempt{}, err
	}
	res, err := checkLine(p.FEN, p.Solution, moves)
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

func checkLine(fen string, solution, moves []string) (MoveCheck, error) {
	g, err := newGame(fen)
	if err != nil {
		return MoveCheck{}, err
	}
	uci := chess.UCINotation{}
	for i, m := range moves {
		if i >= len(solution) {
			return MoveCheck{Status: statusFailed, Correct: false}, nil
		}
		var userMove *chess.Move
		for _, vm := range g.ValidMoves() {
			if uci.Encode(g.Position(), &vm) == m {
				userMove = &vm
				break
			}
		}
		if userMove == nil {
			return MoveCheck{}, fmt.Errorf("%w: move %d is not a legal move", ErrValidation, i+1)
		}
		if solution[i] != m {
			return MoveCheck{Status: statusFailed, Correct: false, Expected: solution[i]}, nil
		}
		if err := g.Move(userMove, nil); err != nil {
			return MoveCheck{}, fmt.Errorf("%w: move %d is not a legal move", ErrValidation, i+1)
		}
	}
	if len(moves) == len(solution) {
		return MoveCheck{Status: statusSolved, Correct: true}, nil
	}
	return MoveCheck{Status: statusInProgress, Correct: true}, nil
}
