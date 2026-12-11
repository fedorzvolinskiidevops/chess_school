package tracks

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("not found")

type CourseRef struct {
	ID          string `json:"id"`
	Slug        string `json:"slug"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Level       string `json:"level"`
	Position    int    `json:"position"`
	LessonCount int    `json:"lesson_count"`
}

type Track struct {
	ID          string      `json:"id"`
	Slug        string      `json:"slug"`
	Title       string      `json:"title"`
	Description string      `json:"description"`
	Level       string      `json:"level"`
	Position    int         `json:"position"`
	IsPublished bool        `json:"is_published"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`
	Courses     []CourseRef `json:"courses,omitempty"`
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const trackColumns = `id, slug, title, description, level, position, is_published, created_at, updated_at`

func scanTrack(row pgx.Row) (Track, error) {
	var t Track
	if err := row.Scan(&t.ID, &t.Slug, &t.Title, &t.Description, &t.Level, &t.Position, &t.IsPublished, &t.CreatedAt, &t.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Track{}, ErrNotFound
		}
		return Track{}, err
	}
	return t, nil
}

func (r *Repository) Tracks(ctx context.Context, onlyPublished bool) ([]Track, error) {
	q := `SELECT ` + trackColumns + ` FROM tracks`
	if onlyPublished {
		q += ` WHERE is_published = true`
	}
	q += ` ORDER BY position, created_at`

	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Track{}
	for rows.Next() {
		t, err := scanTrack(rows)
		if err != nil {
			return nil, err
		}
		list = append(list, t)
	}
	return list, rows.Err()
}

func (r *Repository) TrackBySlug(ctx context.Context, slug string, onlyPublished bool) (Track, error) {
	q := `SELECT ` + trackColumns + ` FROM tracks WHERE slug = $1`
	if onlyPublished {
		q += ` AND is_published = true`
	}
	return scanTrack(r.pool.QueryRow(ctx, q, slug))
}

func (r *Repository) CoursesOfTrack(ctx context.Context, trackID string, onlyPublished bool) ([]CourseRef, error) {
	q := `
		SELECT c.id, c.slug, c.title, c.description, c.level, 0,
		       COUNT(l.id) FILTER (WHERE ($2 = false OR l.is_published = true))
		FROM courses c
		LEFT JOIN lessons l ON l.course_id = c.id
		WHERE c.track_id = $1 AND ($2 = false OR c.is_published = true)
		GROUP BY c.id
		ORDER BY c.created_at`
	rows, err := r.pool.Query(ctx, q, trackID, onlyPublished)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []CourseRef{}
	for rows.Next() {
		var c CourseRef
		if err := rows.Scan(&c.ID, &c.Slug, &c.Title, &c.Description, &c.Level, &c.Position, &c.LessonCount); err != nil {
			return nil, err
		}
		list = append(list, c)
	}
	return list, rows.Err()
}

func (r *Repository) SeedDefaults(ctx context.Context) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO tracks (slug, title, description, level, position) VALUES
		('3-razryad',  'Подготовка к 3 разряду',  'Первый шаг в спортивные шахматы: правила турнира, запись партий, базовая тактика.', 'beginner',     1),
		('2-razryad',  'Подготовка к 2 разряду',  'Расчёт вариантов, типовые дебюты, элементарные эндшпили.',                           'beginner',     2),
		('1-razryad',  'Подготовка к 1 разряду',  'Стратегия, позиционная игра, сложные окончания, турнирная практика.',                'intermediate', 3),
		('kms',        'Подготовка к КМС',        'Глубокая работа: дебютный репертуар, анализ партий, психологическая подготовка.',    'advanced',     4)
		ON CONFLICT (slug) DO NOTHING`)
	return err
}
