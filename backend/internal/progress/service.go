package progress

import (
	"context"
	"fmt"
)

const (
	maxPlayerPosition = 24 * 60 * 60
)

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

var ErrValidation = fmt.Errorf("validation failed")

func validate(rec Record) error {
	if rec.LessonID == "" {
		return fmt.Errorf("%w: lesson_id is required", ErrValidation)
	}
	if !validStatus(rec.Status) {
		return fmt.Errorf("%w: status must be in_progress or completed", ErrValidation)
	}
	if rec.PlayerPosition < 0 || rec.PlayerPosition > maxPlayerPosition {
		return fmt.Errorf("%w: player_position out of range", ErrValidation)
	}
	return nil
}

func (s *Service) Upsert(ctx context.Context, userID string, rec Record) (Record, error) {
	if err := validate(rec); err != nil {
		return Record{}, err
	}
	return s.repo.Upsert(ctx, userID, rec)
}

func (s *Service) ByLesson(ctx context.Context, userID, lessonID string) (Record, error) {
	return s.repo.ByLesson(ctx, userID, lessonID)
}

func (s *Service) ListByUser(ctx context.Context, userID string) ([]LessonRef, error) {
	return s.repo.ListByUser(ctx, userID)
}
