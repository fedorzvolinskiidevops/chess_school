package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("not found")

type UserRecord struct {
	ID           string
	Email        string
	PasswordHash string
	Role         string
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

func (r *Repository) CreateUser(ctx context.Context, email, passwordHash, role string) (UserRecord, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO users (email, password_hash, role)
		VALUES ($1, $2, $3)
		RETURNING id, email, password_hash, role
	`, email, passwordHash, role)

	var u UserRecord
	if err := row.Scan(&u.ID, &u.Email, &u.PasswordHash, &u.Role); err != nil {
		return UserRecord{}, err
	}
	return u, nil
}

func (r *Repository) UserByEmail(ctx context.Context, email string) (UserRecord, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, email, password_hash, role FROM users WHERE email = $1
	`, email)

	var u UserRecord
	if err := row.Scan(&u.ID, &u.Email, &u.PasswordHash, &u.Role); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return UserRecord{}, ErrNotFound
		}
		return UserRecord{}, err
	}
	return u, nil
}

func (r *Repository) UserByID(ctx context.Context, id string) (UserRecord, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, email, password_hash, role FROM users WHERE id = $1
	`, id)

	var u UserRecord
	if err := row.Scan(&u.ID, &u.Email, &u.PasswordHash, &u.Role); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return UserRecord{}, ErrNotFound
		}
		return UserRecord{}, err
	}
	return u, nil
}

type Session struct {
	ID               string
	UserID           string
	RefreshTokenHash string
	ExpiresAt        time.Time
}

func NewRefreshToken() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}

func HashRefreshToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

const refreshTTL = 30 * 24 * time.Hour

func (r *Repository) CreateSession(ctx context.Context, userID, refreshTokenHash, userAgent string) (Session, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO sessions (user_id, refresh_token_hash, user_agent, expires_at)
		VALUES ($1, $2, $3, now() + interval '30 days')
		RETURNING id, user_id, refresh_token_hash, expires_at
	`, userID, refreshTokenHash, userAgent)

	var s Session
	if err := row.Scan(&s.ID, &s.UserID, &s.RefreshTokenHash, &s.ExpiresAt); err != nil {
		return Session{}, err
	}
	return s, nil
}

func (r *Repository) SessionByTokenHash(ctx context.Context, hash string) (Session, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, user_id, refresh_token_hash, expires_at
		FROM sessions
		WHERE refresh_token_hash = $1 AND expires_at > now()
	`, hash)

	var s Session
	if err := row.Scan(&s.ID, &s.UserID, &s.RefreshTokenHash, &s.ExpiresAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Session{}, ErrNotFound
		}
		return Session{}, err
	}
	return s, nil
}

func (r *Repository) DeleteSession(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM sessions WHERE id = $1`, id)
	return err
}

func (r *Repository) RotateSessionToken(ctx context.Context, sessionID, newHash string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE sessions
		SET refresh_token_hash = $2, expires_at = now() + interval '30 days'
		WHERE id = $1
	`, sessionID, newHash)
	return err
}
