package banner

import (
	"context"
	"errors"
	"math/rand"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrNotFound   = errors.New("not found")
	ErrValidation = errors.New("validation failed")
)

type Banner struct {
	ID          string    `json:"id"`
	Title       string    `json:"title"`
	ImageURL    string    `json:"image_url"`
	TargetURL   string    `json:"target_url"`
	Weight      int       `json:"weight"`
	IsActive    bool      `json:"is_active"`
	Impressions int64     `json:"impressions"`
	Clicks      int64     `json:"clicks"`
	CreatedBy   string    `json:"created_by,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const bannerColumns = `id, title, image_url, target_url, weight, is_active, impressions, clicks, COALESCE(created_by::text, ''), created_at, updated_at`

func scanBanner(row pgx.Row) (Banner, error) {
	var b Banner
	if err := row.Scan(&b.ID, &b.Title, &b.ImageURL, &b.TargetURL, &b.Weight, &b.IsActive, &b.Impressions, &b.Clicks, &b.CreatedBy, &b.CreatedAt, &b.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Banner{}, ErrNotFound
		}
		return Banner{}, err
	}
	return b, nil
}

func (r *Repository) CreateBanner(ctx context.Context, b Banner) (Banner, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO banners (title, image_url, target_url, weight, is_active, created_by)
		VALUES ($1, $2, $3, $4, $5, NULLIF($6, '')::uuid)
		RETURNING `+bannerColumns,
		b.Title, b.ImageURL, b.TargetURL, b.Weight, b.IsActive, b.CreatedBy)
	return scanBanner(row)
}

func (r *Repository) UpdateBanner(ctx context.Context, id string, b Banner) (Banner, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE banners SET title = $2, image_url = $3, target_url = $4, weight = $5, is_active = $6, updated_at = now()
		WHERE id = $1
		RETURNING `+bannerColumns,
		id, b.Title, b.ImageURL, b.TargetURL, b.Weight, b.IsActive)
	return scanBanner(row)
}

func (r *Repository) DeleteBanner(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `DELETE FROM banners WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) ListBanners(ctx context.Context) ([]Banner, error) {
	rows, err := r.pool.Query(ctx, `SELECT `+bannerColumns+` FROM banners ORDER BY created_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Banner{}
	for rows.Next() {
		var b Banner
		if err := rows.Scan(&b.ID, &b.Title, &b.ImageURL, &b.TargetURL, &b.Weight, &b.IsActive, &b.Impressions, &b.Clicks, &b.CreatedBy, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, b)
	}
	return list, rows.Err()
}

func (r *Repository) ActiveBanners(ctx context.Context) ([]Banner, error) {
	rows, err := r.pool.Query(ctx, `SELECT `+bannerColumns+` FROM banners WHERE is_active = true ORDER BY weight`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Banner{}
	for rows.Next() {
		var b Banner
		if err := rows.Scan(&b.ID, &b.Title, &b.ImageURL, &b.TargetURL, &b.Weight, &b.IsActive, &b.Impressions, &b.Clicks, &b.CreatedBy, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, b)
	}
	return list, rows.Err()
}

func (r *Repository) IncrementImpression(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `UPDATE banners SET impressions = impressions + 1 WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) IncrementClick(ctx context.Context, id string) error {
	ct, err := r.pool.Exec(ctx, `UPDATE banners SET clicks = clicks + 1 WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func pickWeighted(banners []Banner, rnd *rand.Rand) Banner {
	total := 0
	for _, b := range banners {
		total += b.Weight
	}
	r := 0
	if total > 0 {
		r = rnd.Intn(total)
	}
	for _, b := range banners {
		r -= b.Weight
		if r < 0 {
			return b
		}
	}
	return banners[0]
}
