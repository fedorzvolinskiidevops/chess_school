package courses

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("not found")

type Course struct {
	ID          string    `json:"id"`
	Slug        string    `json:"slug"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	Level       string    `json:"level"`
	TrackID     string    `json:"track_id,omitempty"`
	IsPublished bool      `json:"is_published"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type Lesson struct {
	ID            string    `json:"id"`
	CourseID      string    `json:"course_id"`
	Slug          string    `json:"slug"`
	Title         string    `json:"title"`
	Description   string    `json:"description"`
	RutubeVideoID string    `json:"rutube_video_id"`
	Position      int       `json:"position"`
	IsPublished   bool      `json:"is_published"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const courseColumns = `id, slug, title, description, level, COALESCE(track_id::text, ''), is_published, created_at, updated_at`

func scanCourse(row pgx.Row) (Course, error) {
	var c Course
	if err := row.Scan(&c.ID, &c.Slug, &c.Title, &c.Description, &c.Level, &c.TrackID, &c.IsPublished, &c.CreatedAt, &c.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Course{}, ErrNotFound
		}
		return Course{}, err
	}
	return c, nil
}

func (r *Repository) CreateCourse(ctx context.Context, c Course) (Course, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO courses (slug, title, description, level, track_id, is_published)
		VALUES ($1, $2, $3, $4, NULLIF($5, '')::uuid, $6)
		RETURNING `+courseColumns, c.Slug, c.Title, c.Description, c.Level, c.TrackID, c.IsPublished)
	return scanCourse(row)
}

func (r *Repository) Courses(ctx context.Context, onlyPublished bool) ([]Course, error) {
	q := `SELECT ` + courseColumns + ` FROM courses`
	if onlyPublished {
		q += ` WHERE is_published = true`
	}
	q += ` ORDER BY created_at`

	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Course{}
	for rows.Next() {
		c, err := scanCourse(rows)
		if err != nil {
			return nil, err
		}
		list = append(list, c)
	}
	return list, rows.Err()
}

func (r *Repository) CourseBySlug(ctx context.Context, slug string, onlyPublished bool) (Course, error) {
	q := `SELECT ` + courseColumns + ` FROM courses WHERE slug = $1`
	if onlyPublished {
		q += ` AND is_published = true`
	}
	row := r.pool.QueryRow(ctx, q, slug)
	return scanCourse(row)
}

func (r *Repository) CourseByID(ctx context.Context, id string) (Course, error) {
	row := r.pool.QueryRow(ctx, `SELECT `+courseColumns+` FROM courses WHERE id = $1`, id)
	return scanCourse(row)
}

func (r *Repository) UpdateCourse(ctx context.Context, c Course) (Course, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE courses
		SET slug = $2, title = $3, description = $4, level = $5, track_id = NULLIF($6, '')::uuid, is_published = $7, updated_at = now()
		WHERE id = $1
		RETURNING `+courseColumns, c.ID, c.Slug, c.Title, c.Description, c.Level, c.TrackID, c.IsPublished)
	return scanCourse(row)
}

func (r *Repository) DeleteCourse(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `DELETE FROM courses WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

const lessonColumns = `id, course_id, slug, title, description, rutube_video_id, position, is_published, created_at, updated_at`

func scanLesson(row pgx.Row) (Lesson, error) {
	var l Lesson
	if err := row.Scan(&l.ID, &l.CourseID, &l.Slug, &l.Title, &l.Description, &l.RutubeVideoID, &l.Position, &l.IsPublished, &l.CreatedAt, &l.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Lesson{}, ErrNotFound
		}
		return Lesson{}, err
	}
	return l, nil
}

func (r *Repository) CreateLesson(ctx context.Context, l Lesson) (Lesson, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO lessons (course_id, slug, title, description, rutube_video_id, position, is_published)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING `+lessonColumns, l.CourseID, l.Slug, l.Title, l.Description, l.RutubeVideoID, l.Position, l.IsPublished)
	return scanLesson(row)
}

func (r *Repository) LessonsByCourse(ctx context.Context, courseID string, onlyPublished bool) ([]Lesson, error) {
	q := `SELECT ` + lessonColumns + ` FROM lessons WHERE course_id = $1`
	if onlyPublished {
		q += ` AND is_published = true`
	}
	q += ` ORDER BY position, created_at`

	rows, err := r.pool.Query(ctx, q, courseID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Lesson{}
	for rows.Next() {
		l, err := scanLesson(rows)
		if err != nil {
			return nil, err
		}
		list = append(list, l)
	}
	return list, rows.Err()
}

func (r *Repository) LessonBySlug(ctx context.Context, slug string) (Lesson, error) {
	row := r.pool.QueryRow(ctx, `SELECT `+lessonColumns+` FROM lessons WHERE slug = $1`, slug)
	return scanLesson(row)
}

func (r *Repository) LessonBySlugInCourse(ctx context.Context, courseID, slug string, onlyPublished bool) (Lesson, error) {
	q := `SELECT ` + lessonColumns + ` FROM lessons WHERE course_id = $1 AND slug = $2`
	if onlyPublished {
		q += ` AND is_published = true`
	}
	row := r.pool.QueryRow(ctx, q, courseID, slug)
	return scanLesson(row)
}

func (r *Repository) LessonByID(ctx context.Context, id string) (Lesson, error) {
	row := r.pool.QueryRow(ctx, `SELECT `+lessonColumns+` FROM lessons WHERE id = $1`, id)
	return scanLesson(row)
}

func (r *Repository) UpdateLesson(ctx context.Context, l Lesson) (Lesson, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE lessons
		SET course_id = $2, slug = $3, title = $4, description = $5,
		    rutube_video_id = $6, position = $7, is_published = $8, updated_at = now()
		WHERE id = $1
		RETURNING `+lessonColumns, l.ID, l.CourseID, l.Slug, l.Title, l.Description, l.RutubeVideoID, l.Position, l.IsPublished)
	return scanLesson(row)
}

func (r *Repository) DeleteLesson(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `DELETE FROM lessons WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
