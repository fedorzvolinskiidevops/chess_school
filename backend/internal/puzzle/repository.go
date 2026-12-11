package puzzle

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrNotFound   = errors.New("not found")
	ErrValidation = errors.New("validation failed")
	ErrForbidden  = errors.New("forbidden")
)

type Puzzle struct {
	ID            string    `json:"id"`
	Title         string    `json:"title"`
	FEN           string    `json:"fen"`
	Solution      []string  `json:"solution,omitempty"`
	OpponentMoves []string  `json:"opponent_moves,omitempty"`
	Theme         string    `json:"theme"`
	Difficulty    int       `json:"difficulty"`
	SetID         string    `json:"set_id,omitempty"`
	CreatedBy     string    `json:"created_by,omitempty"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

type Set struct {
	ID          string    `json:"id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	CreatedBy   string    `json:"created_by,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type SetWithStats struct {
	Set
	PuzzleCount int `json:"puzzle_count"`
}

type SetProgress struct {
	SetID        string `json:"set_id"`
	Total        int    `json:"total"`
	SolvedByUser int    `json:"solved_by_user"`
}

type Attempt struct {
	ID        string    `json:"id"`
	PuzzleID  string    `json:"puzzle_id"`
	UserID    string    `json:"user_id"`
	Moves     []string  `json:"moves"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

type Stats struct {
	AttemptsTotal int `json:"attempts_total"`
	SolvedTotal   int `json:"solved_total"`
	FailedTotal   int `json:"failed_total"`
	SolvedPuzzles int `json:"solved_puzzles"`
}

type Filters struct {
	Theme      string
	Difficulty int
	SetID      string
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const puzzleColumns = `id, title, fen, solution, opponent_moves, theme, difficulty, COALESCE(set_id::text, ''), COALESCE(created_by::text, ''), created_at, updated_at`

func scanPuzzle(row pgx.Row) (Puzzle, error) {
	var p Puzzle
	if err := row.Scan(&p.ID, &p.Title, &p.FEN, &p.Solution, &p.OpponentMoves, &p.Theme, &p.Difficulty, &p.SetID, &p.CreatedBy, &p.CreatedAt, &p.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Puzzle{}, ErrNotFound
		}
		return Puzzle{}, err
	}
	return p, nil
}

func isFKViolation(err error) bool {
	if err == nil {
		return false
	}
	var pgErr interface{ SQLState() string }
	if errors.As(err, &pgErr) {
		return pgErr.SQLState() == "23503"
	}
	return false
}

func (r *Repository) CreatePuzzle(ctx context.Context, p Puzzle) (Puzzle, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO puzzles (title, fen, solution, opponent_moves, theme, difficulty, set_id, created_by)
		VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, '')::uuid, NULLIF($8, '')::uuid)
		RETURNING `+puzzleColumns,
		p.Title, p.FEN, p.Solution, p.OpponentMoves, p.Theme, p.Difficulty, p.SetID, p.CreatedBy)
	return scanPuzzle(row)
}

func (r *Repository) ListPuzzles(ctx context.Context, f Filters) ([]Puzzle, error) {
	q := `SELECT ` + puzzleColumns + ` FROM puzzles`
	var args []any
	var conds []string
	if f.Theme != "" {
		args = append(args, f.Theme)
		conds = append(conds, fmt.Sprintf("theme = $%d", len(args)))
	}
	if f.Difficulty > 0 {
		args = append(args, f.Difficulty)
		conds = append(conds, fmt.Sprintf("difficulty = $%d", len(args)))
	}
	if f.SetID != "" {
		args = append(args, f.SetID)
		conds = append(conds, fmt.Sprintf("set_id = $%d", len(args)))
	}
	if len(conds) > 0 {
		q += " WHERE " + strings.Join(conds, " AND ")
	}
	q += ` ORDER BY difficulty, created_at`

	rows, err := r.pool.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Puzzle{}
	for rows.Next() {
		var p Puzzle
		if err := rows.Scan(&p.ID, &p.Title, &p.FEN, &p.Solution, &p.OpponentMoves, &p.Theme, &p.Difficulty, &p.SetID, &p.CreatedBy, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, p)
	}
	return list, rows.Err()
}

func (r *Repository) PuzzleByID(ctx context.Context, id string) (Puzzle, error) {
	return scanPuzzle(r.pool.QueryRow(ctx, `SELECT `+puzzleColumns+` FROM puzzles WHERE id = $1`, id))
}

func (r *Repository) UpdatePuzzle(ctx context.Context, id string, p Puzzle) (Puzzle, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE puzzles SET title = $2, fen = $3, solution = $4, opponent_moves = $5, theme = $6, difficulty = $7, set_id = NULLIF($8, '')::uuid, updated_at = now()
		WHERE id = $1
		RETURNING `+puzzleColumns,
		id, p.Title, p.FEN, p.Solution, p.OpponentMoves, p.Theme, p.Difficulty, p.SetID)
	return scanPuzzle(row)
}

func (r *Repository) DeletePuzzle(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `DELETE FROM puzzles WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) CreateAttempt(ctx context.Context, puzzleID, userID string, moves []string, status string) (Attempt, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO puzzle_attempts (puzzle_id, user_id, moves, status)
		VALUES ($1, $2, $3, $4)
		RETURNING id, puzzle_id, user_id, moves, status, created_at`,
		puzzleID, userID, moves, status)
	var a Attempt
	if err := row.Scan(&a.ID, &a.PuzzleID, &a.UserID, &a.Moves, &a.Status, &a.CreatedAt); err != nil {
		if isFKViolation(err) {
			return Attempt{}, ErrNotFound
		}
		return Attempt{}, err
	}
	return a, nil
}

func (r *Repository) StatsByUser(ctx context.Context, userID string) (Stats, error) {
	var s Stats
	row := r.pool.QueryRow(ctx, `
		SELECT COUNT(*),
		       COUNT(*) FILTER (WHERE status = 'solved'),
		       COUNT(*) FILTER (WHERE status = 'failed'),
		       COUNT(DISTINCT puzzle_id) FILTER (WHERE status = 'solved')
		FROM puzzle_attempts
		WHERE user_id = $1`, userID)
	if err := row.Scan(&s.AttemptsTotal, &s.SolvedTotal, &s.FailedTotal, &s.SolvedPuzzles); err != nil {
		return Stats{}, err
	}
	return s, nil
}

func (r *Repository) CreateSet(ctx context.Context, s Set) (Set, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO puzzle_sets (title, description, created_by)
		VALUES ($1, $2, NULLIF($3, '')::uuid)
		RETURNING id, title, description, COALESCE(created_by::text, ''), created_at, updated_at`,
		s.Title, s.Description, s.CreatedBy)
	return scanSet(row)
}

func scanSet(row pgx.Row) (Set, error) {
	var s Set
	if err := row.Scan(&s.ID, &s.Title, &s.Description, &s.CreatedBy, &s.CreatedAt, &s.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Set{}, ErrNotFound
		}
		return Set{}, err
	}
	return s, nil
}

func (r *Repository) ListSets(ctx context.Context) ([]SetWithStats, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT s.id, s.title, s.description, COALESCE(s.created_by::text, ''), s.created_at, s.updated_at,
		       COUNT(p.id)
		FROM puzzle_sets s
		LEFT JOIN puzzles p ON p.set_id = s.id
		GROUP BY s.id
		ORDER BY s.created_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []SetWithStats{}
	for rows.Next() {
		var s SetWithStats
		if err := rows.Scan(&s.ID, &s.Title, &s.Description, &s.CreatedBy, &s.CreatedAt, &s.UpdatedAt, &s.PuzzleCount); err != nil {
			return nil, err
		}
		list = append(list, s)
	}
	return list, rows.Err()
}

func (r *Repository) SetByID(ctx context.Context, id string) (Set, error) {
	return scanSet(r.pool.QueryRow(ctx, `
		SELECT id, title, description, COALESCE(created_by::text, ''), created_at, updated_at
		FROM puzzle_sets WHERE id = $1`, id))
}

func (r *Repository) UpdateSet(ctx context.Context, id string, s Set) (Set, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE puzzle_sets SET title = $2, description = $3, updated_at = now()
		WHERE id = $1
		RETURNING id, title, description, COALESCE(created_by::text, ''), created_at, updated_at`,
		id, s.Title, s.Description)
	return scanSet(row)
}

func (r *Repository) DeleteSet(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `DELETE FROM puzzle_sets WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) SetPuzzleSet(ctx context.Context, puzzleID, setID string) error {
	ct, err := r.pool.Exec(ctx, `
		UPDATE puzzles SET set_id = NULLIF($2, '')::uuid, updated_at = now()
		WHERE id = $1`, puzzleID, setID)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) SetProgressByUser(ctx context.Context, userID string) ([]SetProgress, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT s.id,
		       COUNT(p.id),
		       COUNT(DISTINCT pa.puzzle_id) FILTER (WHERE pa.status = 'solved')
		FROM puzzle_sets s
		LEFT JOIN puzzles p ON p.set_id = s.id
		LEFT JOIN puzzle_attempts pa ON pa.puzzle_id = p.id AND pa.user_id = $1
		GROUP BY s.id
		ORDER BY s.created_at`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []SetProgress{}
	for rows.Next() {
		var sp SetProgress
		if err := rows.Scan(&sp.SetID, &sp.Total, &sp.SolvedByUser); err != nil {
			return nil, err
		}
		list = append(list, sp)
	}
	return list, rows.Err()
}
