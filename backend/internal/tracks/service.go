package tracks

import (
	"context"
	"log/slog"
)

type Service struct {
	repo   *Repository
	logger *slog.Logger
	seeded bool
}

func NewService(repo *Repository, logger *slog.Logger) *Service {
	return &Service{repo: repo, logger: logger}
}

func (s *Service) Tracks(ctx context.Context, onlyPublished bool) ([]Track, error) {
	if err := s.ensureSeed(ctx); err != nil {
		return nil, err
	}
	return s.repo.Tracks(ctx, onlyPublished)
}

func (s *Service) TrackBySlug(ctx context.Context, slug string, onlyPublished bool) (Track, []CourseRef, error) {
	if err := s.ensureSeed(ctx); err != nil {
		return Track{}, nil, err
	}
	t, err := s.repo.TrackBySlug(ctx, slug, onlyPublished)
	if err != nil {
		return Track{}, nil, err
	}
	courses, err := s.repo.CoursesOfTrack(ctx, t.ID, onlyPublished)
	if err != nil {
		return Track{}, nil, err
	}
	return t, courses, nil
}

// ensureSeed creates the four default rank tracks once per process.
func (s *Service) ensureSeed(ctx context.Context) error {
	if s.seeded {
		return nil
	}
	if err := s.repo.SeedDefaults(ctx); err != nil {
		return err
	}
	s.seeded = true
	s.logger.Info("tracks seed ensured")
	return nil
}
