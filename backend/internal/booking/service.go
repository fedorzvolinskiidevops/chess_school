package booking

import (
	"context"
	"fmt"
	"time"

	"github.com/zvolinskiypvzozon/chess_school/backend/internal/notify"
)

const (
	minSlotMinutes = 15
	maxSlotHours   = 4
)

type Notifier interface {
	Send(ctx context.Context, msg notify.Message) error
}

type Service struct {
	repo   *Repository
	notify Notifier
	now    func() time.Time
}

func NewService(repo *Repository, notify Notifier) *Service {
	return &Service{repo: repo, notify: notify, now: time.Now}
}

func (s *Service) CreateSlot(ctx context.Context, teacherID string, startsAt, endsAt time.Time) (Slot, error) {
	if !startsAt.Before(endsAt) {
		return Slot{}, fmt.Errorf("%w: ends_at must be after starts_at", ErrValidation)
	}
	if startsAt.Before(s.now()) {
		return Slot{}, fmt.Errorf("%w: slot cannot start in the past", ErrValidation)
	}
	duration := endsAt.Sub(startsAt)
	if duration < minSlotMinutes*time.Minute || duration > maxSlotHours*time.Hour {
		return Slot{}, fmt.Errorf("%w: slot duration must be %d minutes to %d hours", ErrValidation, minSlotMinutes, maxSlotHours)
	}
	return s.repo.CreateSlot(ctx, Slot{TeacherID: teacherID, StartsAt: startsAt, EndsAt: endsAt})
}

func (s *Service) Slots(ctx context.Context, onlyFree bool) ([]SlotWithStatus, error) {
	return s.repo.Slots(ctx, onlyFree)
}

func (s *Service) DeleteSlot(ctx context.Context, slotID, teacherID string) error {
	return s.repo.DeleteSlot(ctx, slotID, teacherID)
}

func (s *Service) Book(ctx context.Context, slotID, studentID, studentEmail string) (Booking, error) {
	slot, err := s.repo.SlotByID(ctx, slotID)
	if err != nil {
		return Booking{}, err
	}
	if slot.StartsAt.Before(s.now()) {
		return Booking{}, fmt.Errorf("%w: slot is in the past", ErrValidation)
	}
	created, err := s.repo.BookSlot(ctx, slotID, studentID)
	if err != nil {
		return Booking{}, err
	}
	s.send(ctx, studentEmail, slot, "Занятие забронировано")
	return created, nil
}

func (s *Service) Confirm(ctx context.Context, bookingID, teacherID string) (BookingDetails, error) {
	details, err := s.authorizedBooking(ctx, bookingID, teacherID)
	if err != nil {
		return BookingDetails{}, err
	}
	if details.Status != "pending" {
		return BookingDetails{}, fmt.Errorf("%w: only pending booking can be confirmed", ErrInvalidTransition)
	}
	updated, err := s.repo.UpdateBookingStatus(ctx, bookingID, "confirmed")
	if err != nil {
		return BookingDetails{}, err
	}
	details.Booking = updated
	s.send(ctx, details.StudentEmail, slotOf(details), "Занятие подтверждено")
	return details, nil
}

func (s *Service) Cancel(ctx context.Context, bookingID, userID string) (BookingDetails, error) {
	details, err := s.repo.BookingByID(ctx, bookingID)
	if err != nil {
		return BookingDetails{}, err
	}
	slot, err := s.repo.SlotByID(ctx, details.SlotID)
	if err != nil {
		return BookingDetails{}, err
	}
	if details.StudentID != userID && slot.TeacherID != userID {
		return BookingDetails{}, ErrForbidden
	}
	if details.Status == "cancelled" {
		return BookingDetails{}, fmt.Errorf("%w: booking is already cancelled", ErrInvalidTransition)
	}
	updated, err := s.repo.UpdateBookingStatus(ctx, bookingID, "cancelled")
	if err != nil {
		return BookingDetails{}, err
	}
	details.Booking = updated
	s.send(ctx, details.StudentEmail, slot, "Занятие отменено")
	return details, nil
}

func (s *Service) MyBookings(ctx context.Context, userID string) ([]BookingDetails, error) {
	return s.repo.BookingsByUser(ctx, userID)
}

func (s *Service) authorizedBooking(ctx context.Context, bookingID, teacherID string) (BookingDetails, error) {
	details, err := s.repo.BookingByID(ctx, bookingID)
	if err != nil {
		return BookingDetails{}, err
	}
	slot, err := s.repo.SlotByID(ctx, details.SlotID)
	if err != nil {
		return BookingDetails{}, err
	}
	if slot.TeacherID != teacherID {
		return BookingDetails{}, ErrForbidden
	}
	return details, nil
}

func (s *Service) send(ctx context.Context, to string, slot Slot, subject string) {
	if to == "" {
		return
	}
	msg := notify.Message{
		To:      to,
		Subject: subject,
		Body: fmt.Sprintf("Занятие %s — %s (UTC).",
			slot.StartsAt.Format("02.01 15:04"), slot.EndsAt.Format("15:04")),
	}
	_ = s.notify.Send(ctx, msg)
}

func slotOf(details BookingDetails) Slot {
	return Slot{StartsAt: details.StartsAt, EndsAt: details.EndsAt}
}
