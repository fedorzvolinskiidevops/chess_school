package courses

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
)

var (
	ErrValidation = errors.New("validation failed")
	ErrConflict   = errors.New("conflict")
)

var slugRe = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)

var validLevels = map[string]struct{}{
	"beginner":     {},
	"intermediate": {},
	"advanced":     {},
}

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func normalizeSlug(s string) string {
	return strings.ToLower(strings.TrimSpace(s))
}

func validateCourse(c Course) error {
	if !slugRe.MatchString(c.Slug) {
		return fmt.Errorf("%w: slug must be lowercase kebab-case", ErrValidation)
	}
	if strings.TrimSpace(c.Title) == "" {
		return fmt.Errorf("%w: title is required", ErrValidation)
	}
	if _, ok := validLevels[c.Level]; !ok {
		return fmt.Errorf("%w: level must be beginner, intermediate or advanced", ErrValidation)
	}
	return nil
}

func validateLesson(l Lesson) error {
	if !slugRe.MatchString(l.Slug) {
		return fmt.Errorf("%w: slug must be lowercase kebab-case", ErrValidation)
	}
	if strings.TrimSpace(l.Title) == "" {
		return fmt.Errorf("%w: title is required", ErrValidation)
	}
	if l.Position < 0 {
		return fmt.Errorf("%w: position must be >= 0", ErrValidation)
	}
	return nil
}

func (s *Service) CreateCourse(ctx context.Context, c Course) (Course, error) {
	c.Slug = normalizeSlug(c.Slug)
	if err := validateCourse(c); err != nil {
		return Course{}, err
	}
	created, err := s.repo.CreateCourse(ctx, Course{
		Slug:        c.Slug,
		Title:       c.Title,
		Description: c.Description,
		Level:       c.Level,
		TrackID:     c.TrackID,
		IsPublished: c.IsPublished,
	})
	if err != nil {
		if isUniqueViolation(err) {
			return Course{}, fmt.Errorf("%w: slug already exists", ErrConflict)
		}
		if isFKViolation(err) {
			return Course{}, fmt.Errorf("%w: track_id does not exist", ErrValidation)
		}
		return Course{}, err
	}
	return created, nil
}

func (s *Service) Courses(ctx context.Context, onlyPublished bool) ([]Course, error) {
	return s.repo.Courses(ctx, onlyPublished)
}

func (s *Service) CourseBySlug(ctx context.Context, slug string, onlyPublished bool) (Course, error) {
	return s.repo.CourseBySlug(ctx, slug, onlyPublished)
}

func (s *Service) LessonsByCourse(ctx context.Context, courseID string, onlyPublished bool) ([]Lesson, error) {
	return s.repo.LessonsByCourse(ctx, courseID, onlyPublished)
}

func (s *Service) LessonBySlug(ctx context.Context, slug string) (Lesson, error) {
	return s.repo.LessonBySlug(ctx, slug)
}

func (s *Service) LessonInCourse(ctx context.Context, courseSlug, lessonSlug string, onlyPublished bool) (Course, Lesson, error) {
	course, err := s.repo.CourseBySlug(ctx, courseSlug, onlyPublished)
	if err != nil {
		return Course{}, Lesson{}, err
	}
	lesson, err := s.repo.LessonBySlugInCourse(ctx, course.ID, lessonSlug, onlyPublished)
	if err != nil {
		return Course{}, Lesson{}, err
	}
	return course, lesson, nil
}

func (s *Service) UpdateCourse(ctx context.Context, id string, c Course) (Course, error) {
	c.Slug = normalizeSlug(c.Slug)
	if err := validateCourse(c); err != nil {
		return Course{}, err
	}
	updated, err := s.repo.UpdateCourse(ctx, Course{
		ID:          id,
		Slug:        c.Slug,
		Title:       c.Title,
		Description: c.Description,
		Level:       c.Level,
		TrackID:     c.TrackID,
		IsPublished: c.IsPublished,
	})
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return Course{}, err
		}
		if isUniqueViolation(err) {
			return Course{}, fmt.Errorf("%w: slug already exists", ErrConflict)
		}
		if isFKViolation(err) {
			return Course{}, fmt.Errorf("%w: track_id does not exist", ErrValidation)
		}
		return Course{}, err
	}
	return updated, nil
}

func (s *Service) DeleteCourse(ctx context.Context, id string) error {
	return s.repo.DeleteCourse(ctx, id)
}

func (s *Service) CreateLesson(ctx context.Context, courseID string, l Lesson) (Lesson, error) {
	l.Slug = normalizeSlug(l.Slug)
	if err := validateLesson(l); err != nil {
		return Lesson{}, err
	}
	if _, err := s.repo.CourseByID(ctx, courseID); err != nil {
		return Lesson{}, err
	}
	created, err := s.repo.CreateLesson(ctx, Lesson{
		CourseID:      courseID,
		Slug:          l.Slug,
		Title:         l.Title,
		Description:   l.Description,
		RutubeVideoID: l.RutubeVideoID,
		Position:      l.Position,
		IsPublished:   l.IsPublished,
	})
	if err != nil {
		if isUniqueViolation(err) {
			return Lesson{}, fmt.Errorf("%w: slug already exists", ErrConflict)
		}
		return Lesson{}, err
	}
	return created, nil
}

func (s *Service) UpdateLesson(ctx context.Context, lessonID string, l Lesson) (Lesson, error) {
	l.Slug = normalizeSlug(l.Slug)
	if err := validateLesson(l); err != nil {
		return Lesson{}, err
	}

	current, err := s.repo.LessonByID(ctx, lessonID)
	if err != nil {
		return Lesson{}, err
	}

	courseID := l.CourseID
	if courseID == "" {
		courseID = current.CourseID
	}
	if _, err := s.repo.CourseByID(ctx, courseID); err != nil {
		return Lesson{}, err
	}

	position := l.Position
	if l.ID == "" && l.Position == 0 && l.CourseID == "" {
		position = current.Position
	}

	updated, err := s.repo.UpdateLesson(ctx, Lesson{
		ID:            current.ID,
		CourseID:      courseID,
		Slug:          l.Slug,
		Title:         l.Title,
		Description:   l.Description,
		RutubeVideoID: l.RutubeVideoID,
		Position:      position,
		IsPublished:   l.IsPublished,
	})
	if err != nil {
		if isUniqueViolation(err) {
			return Lesson{}, fmt.Errorf("%w: slug already exists", ErrConflict)
		}
		return Lesson{}, err
	}
	return updated, nil
}

func (s *Service) DeleteLesson(ctx context.Context, lessonID string) error {
	return s.repo.DeleteLesson(ctx, lessonID)
}

func isUniqueViolation(err error) bool {
	return hasSQLState(err, "23505")
}

func isFKViolation(err error) bool {
	return hasSQLState(err, "23503")
}

func hasSQLState(err error, state string) bool {
	if err == nil {
		return false
	}
	var pgErr interface{ SQLState() string }
	if errors.As(err, &pgErr) {
		return pgErr.SQLState() == state
	}
	return false
}
