package banner

import (
	"context"
	"fmt"
	"math/rand"
	"net/url"
)

type Service struct {
	repo *Repository
	rnd  *rand.Rand
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo, rnd: rand.New(rand.NewSource(rand.Int63()))}
}

func validateBanner(b Banner) error {
	if b.Title == "" {
		return fmt.Errorf("%w: title is required", ErrValidation)
	}
	if !isHTTPURL(b.ImageURL) {
		return fmt.Errorf("%w: image_url must be an http(s) URL", ErrValidation)
	}
	if !isHTTPURL(b.TargetURL) {
		return fmt.Errorf("%w: target_url must be an http(s) URL", ErrValidation)
	}
	if b.Weight < 1 || b.Weight > 100 {
		return fmt.Errorf("%w: weight must be between 1 and 100", ErrValidation)
	}
	return nil
}

func isHTTPURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}

func (s *Service) CreateBanner(ctx context.Context, createdBy string, b Banner) (Banner, error) {
	if err := validateBanner(b); err != nil {
		return Banner{}, err
	}
	b.CreatedBy = createdBy
	return s.repo.CreateBanner(ctx, b)
}

func (s *Service) UpdateBanner(ctx context.Context, id string, b Banner) (Banner, error) {
	if err := validateBanner(b); err != nil {
		return Banner{}, err
	}
	return s.repo.UpdateBanner(ctx, id, b)
}

func (s *Service) DeleteBanner(ctx context.Context, id string) error {
	return s.repo.DeleteBanner(ctx, id)
}

func (s *Service) ListBanners(ctx context.Context) ([]Banner, error) {
	return s.repo.ListBanners(ctx)
}

// SlotForUser picks one active banner with weight probability and
// records an impression. Returns nil-safe ErrNotFound when no banners.
func (s *Service) Slot(ctx context.Context) (Banner, error) {
	banners, err := s.repo.ActiveBanners(ctx)
	if err != nil {
		return Banner{}, err
	}
	if len(banners) == 0 {
		return Banner{}, ErrNotFound
	}
	picked := pickWeighted(banners, s.rnd)
	if err := s.repo.IncrementImpression(ctx, picked.ID); err != nil {
		return Banner{}, err
	}
	return picked, nil
}

func (s *Service) RegisterClick(ctx context.Context, id string) error {
	return s.repo.IncrementClick(ctx, id)
}
