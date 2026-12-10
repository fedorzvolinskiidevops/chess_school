package progress

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("not found")

var (
	StatusInProgress = "in_progress"
	StatusCompleted  = "completed"
)

func validStatus(s string) bool {
	return s == StatusInProgress || s == StatusCompleted
}

type Record struct {
	LessonID       string    `json:"lesson_id"`
	Status         string    `json:"status"`
	PlayerPosition int       `json:"player_position"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type LessonRef struct {
	LessonID        string `json:"lesson_id"`
	LessonSlug      string `json:"lesson_slug"`
	LessonTitle     string `json:"lesson_title"`
	CourseID        string `json:"course_id"`
	CourseSlug      string `json:"course_slug"`
	CourseTitle     string `json:"course_title"`
	Status          string `json:"status"`
	PlayerPosition  int    `json:"player_position"`
	LessonUpdatedAt time.Time `json:"updated_at"`
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const recordColumns = `lesson_id, status, player_position, updated_at`

func scanRecord(row pgx.Row) (Record, error) {
	var p Record
	if err := row.Scan(&p.LessonID, &p.Status, &p.PlayerPosition, &p.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Record{}, ErrNotFound
		}
		return Record{}, err
	}
	return p, nil
}

func (r *Repository) Upsert(ctx context.Context, userID string, rec Record) (Record, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO lesson_progress (user_id, lesson_id, status, player_position)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id, lesson_id)
		DO UPDATE SET status = $3, player_position = $4, updated_at = now()
		RETURNING `+recordColumns, userID, rec.LessonID, rec.Status, rec.PlayerPosition)
	return scanRecord(row)
}

func (r *Repository) ByLesson(ctx context.Context, userID, lessonID string) (Record, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT `+recordColumns+` FROM lesson_progress
		WHERE user_id = $1 AND lesson_id = $2`, userID, lessonID)
	return scanRecord(row)
}

func (r *Repository) ListByUser(ctx context.Context, userID string) ([]LessonRef, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT l.id, l.slug, l.title,
		       c.id, c.slug, c.title,
		       p.status, p.player_position, p.updated_at
		FROM lesson_progress p
		JOIN lessons l ON l.id = p.lesson_id
		JOIN courses c ON c.id = l.course_id
		WHERE p.user_id = $1
		ORDER BY p.updated_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []LessonRef{}
	for rows.Next() {
		var ref LessonRef
		if err := rows.Scan(&ref.LessonID, &ref.LessonSlug, &ref.LessonTitle,
			&ref.CourseID, &ref.CourseSlug, &ref.CourseTitle,
			&ref.Status, &ref.PlayerPosition, &ref.LessonUpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, ref)
	}
	return list, rows.Err()
}
