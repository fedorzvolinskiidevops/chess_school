package auth

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
)

var (
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrEmailTaken         = errors.New("email already taken")
	ErrValidation         = errors.New("validation failed")
)

var emailRe = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

type Service struct {
	repo      *Repository
	jwtSecret string
	now       func() time.Time
}

func NewService(repo *Repository, jwtSecret string) *Service {
	return &Service{repo: repo, jwtSecret: jwtSecret, now: time.Now}
}

func validateCredentials(email, password string) error {
	if !emailRe.MatchString(email) {
		return fmt.Errorf("%w: invalid email", ErrValidation)
	}
	if len(password) < 8 {
		return fmt.Errorf("%w: password must be at least 8 characters", ErrValidation)
	}
	return nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func (s *Service) Register(ctx context.Context, email, password, userAgent string) (User, TokenPair, error) {
	email = normalizeEmail(email)
	if err := validateCredentials(email, password); err != nil {
		return User{}, TokenPair{}, err
	}

	if _, err := s.repo.UserByEmail(ctx, email); err == nil {
		return User{}, TokenPair{}, ErrEmailTaken
	} else if !errors.Is(err, ErrNotFound) {
		return User{}, TokenPair{}, err
	}

	hash, err := HashPassword(password)
	if err != nil {
		return User{}, TokenPair{}, err
	}

	user, err := s.repo.CreateUser(ctx, email, hash, "student")
	if err != nil {
		return User{}, TokenPair{}, err
	}
	appUser := User{ID: user.ID, Email: user.Email, Role: user.Role}

	pair, err := s.issueTokens(ctx, appUser, userAgent)
	if err != nil {
		return User{}, TokenPair{}, err
	}
	return appUser, pair, nil
}

func (s *Service) Login(ctx context.Context, email, password, userAgent string) (User, TokenPair, error) {
	email = normalizeEmail(email)
	record, err := s.repo.UserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return User{}, TokenPair{}, ErrInvalidCredentials
		}
		return User{}, TokenPair{}, err
	}
	if !CheckPassword(record.PasswordHash, password) {
		return User{}, TokenPair{}, ErrInvalidCredentials
	}

	user := User{ID: record.ID, Email: record.Email, Role: record.Role}

	pair, err := s.issueTokens(ctx, user, userAgent)
	if err != nil {
		return User{}, TokenPair{}, err
	}
	return user, pair, nil
}

func (s *Service) Refresh(ctx context.Context, refreshToken, userAgent string) (User, TokenPair, error) {
	session, err := s.repo.SessionByTokenHash(ctx, HashRefreshToken(refreshToken))
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return User{}, TokenPair{}, ErrInvalidCredentials
		}
		return User{}, TokenPair{}, err
	}

	record, err := s.repo.UserByID(ctx, session.UserID)
	if err != nil {
		return User{}, TokenPair{}, err
	}
	user := User{ID: record.ID, Email: record.Email, Role: record.Role}

	pair, err := s.newTokens(ctx, user, session.ID)
	if err != nil {
		return User{}, TokenPair{}, err
	}

	return user, pair, nil
}

func (s *Service) Logout(ctx context.Context, refreshToken string) error {
	session, err := s.repo.SessionByTokenHash(ctx, HashRefreshToken(refreshToken))
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return nil
		}
		return err
	}
	return s.repo.DeleteSession(ctx, session.ID)
}

func (s *Service) issueTokens(ctx context.Context, user User, userAgent string) (TokenPair, error) {
	access, err := SignAccessToken(s.jwtSecret, user.ID, user.Role, s.now())
	if err != nil {
		return TokenPair{}, err
	}

	refresh, err := NewRefreshToken()
	if err != nil {
		return TokenPair{}, err
	}

	if _, err := s.repo.CreateSession(ctx, user.ID, HashRefreshToken(refresh), userAgent); err != nil {
		return TokenPair{}, err
	}

	return TokenPair{AccessToken: access, RefreshToken: refresh}, nil
}

func (s *Service) newTokens(ctx context.Context, user User, sessionID string) (TokenPair, error) {
	access, err := SignAccessToken(s.jwtSecret, user.ID, user.Role, s.now())
	if err != nil {
		return TokenPair{}, err
	}

	refresh, err := NewRefreshToken()
	if err != nil {
		return TokenPair{}, err
	}

	if err := s.repo.RotateSessionToken(ctx, sessionID, HashRefreshToken(refresh)); err != nil {
		return TokenPair{}, err
	}

	return TokenPair{AccessToken: access, RefreshToken: refresh}, nil
}
