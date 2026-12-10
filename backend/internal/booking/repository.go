package booking

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrNotFound        = errors.New("not found")
	ErrValidation      = errors.New("validation failed")
	ErrSlotTaken       = errors.New("slot already booked")
	ErrSlotOverlaps    = errors.New("slot overlaps another slot")
	ErrForbidden       = errors.New("forbidden")
	ErrInvalidTransition = errors.New("invalid status transition")
)

type Slot struct {
	ID        string    `json:"id"`
	TeacherID string    `json:"teacher_id"`
	StartsAt  time.Time `json:"starts_at"`
	EndsAt    time.Time `json:"ends_at"`
	CreatedAt time.Time `json:"created_at"`
}

type SlotWithStatus struct {
	Slot
	BookingID string `json:"booking_id,omitempty"`
	BookedBy  string `json:"booked_by,omitempty"`
	Status    string `json:"status,omitempty"`
}

type Booking struct {
	ID        string    `json:"id"`
	SlotID    string    `json:"slot_id"`
	StudentID string    `json:"student_id"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type BookingDetails struct {
	Booking
	TeacherEmail string    `json:"teacher_email"`
	StudentEmail string    `json:"student_email"`
	StartsAt     time.Time `json:"starts_at"`
	EndsAt       time.Time `json:"ends_at"`
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

func isOverlapViolation(err error) bool {
	if err == nil {
		return false
	}
	var pgErr interface{ SQLState() string }
	if errors.As(err, &pgErr) {
		return pgErr.SQLState() == "23P01"
	}
	return false
}

func (r *Repository) CreateSlot(ctx context.Context, s Slot) (Slot, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO booking_slots (teacher_id, starts_at, ends_at)
		VALUES ($1, $2, $3)
		RETURNING id, teacher_id, starts_at, ends_at, created_at`,
		s.TeacherID, s.StartsAt, s.EndsAt)
	var slot Slot
	if err := row.Scan(&slot.ID, &slot.TeacherID, &slot.StartsAt, &slot.EndsAt, &slot.CreatedAt); err != nil {
		if isOverlapViolation(err) {
			return Slot{}, ErrSlotOverlaps
		}
		return Slot{}, err
	}
	return slot, nil
}

func (r *Repository) Slots(ctx context.Context, onlyFree bool) ([]SlotWithStatus, error) {
	q := `
		SELECT s.id, s.teacher_id, s.starts_at, s.ends_at, s.created_at,
		       COALESCE(b.id::text, ''), COALESCE(b.student_id::text, ''), COALESCE(b.status, '')
		FROM booking_slots s
		LEFT JOIN bookings b ON b.slot_id = s.id AND b.status != 'cancelled'`
	if onlyFree {
		q += ` WHERE b.id IS NULL AND s.starts_at > now()`
	}
	q += ` ORDER BY s.starts_at`

	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []SlotWithStatus{}
	for rows.Next() {
		var s SlotWithStatus
		if err := rows.Scan(&s.ID, &s.TeacherID, &s.StartsAt, &s.EndsAt, &s.CreatedAt, &s.BookingID, &s.BookedBy, &s.Status); err != nil {
			return nil, err
		}
		list = append(list, s)
	}
	return list, rows.Err()
}

func (r *Repository) SlotByID(ctx context.Context, id string) (Slot, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, teacher_id, starts_at, ends_at, created_at
		FROM booking_slots WHERE id = $1`, id)
	var s Slot
	if err := row.Scan(&s.ID, &s.TeacherID, &s.StartsAt, &s.EndsAt, &s.CreatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Slot{}, ErrNotFound
		}
		return Slot{}, err
	}
	return s, nil
}

func (r *Repository) DeleteSlot(ctx context.Context, id, teacherID string) error {
	ct, err := r.pool.Exec(ctx, `
		DELETE FROM booking_slots
		WHERE id = $1 AND teacher_id = $2
		  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = $1 AND b.status != 'cancelled')`,
		id, teacherID)
	if err != nil {
		return err
	}
	if ct.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) BookSlot(ctx context.Context, slotID, studentID string) (Booking, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO bookings (slot_id, student_id, status)
		VALUES ($1, $2, 'pending')
		RETURNING id, slot_id, student_id, status, created_at, updated_at`,
		slotID, studentID)
	var b Booking
	if err := row.Scan(&b.ID, &b.SlotID, &b.StudentID, &b.Status, &b.CreatedAt, &b.UpdatedAt); err != nil {
		if isUniqueViolation(err) {
			return Booking{}, ErrSlotTaken
		}
		if isFKViolation(err) {
			return Booking{}, ErrNotFound
		}
		return Booking{}, err
	}
	return b, nil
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

func (r *Repository) UpdateBookingStatus(ctx context.Context, bookingID, status string) (Booking, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE bookings SET status = $2, updated_at = now()
		WHERE id = $1
		RETURNING id, slot_id, student_id, status, created_at, updated_at`,
		bookingID, status)
	var b Booking
	if err := row.Scan(&b.ID, &b.SlotID, &b.StudentID, &b.Status, &b.CreatedAt, &b.UpdatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Booking{}, ErrNotFound
		}
		return Booking{}, err
	}
	return b, nil
}

func (r *Repository) BookingByID(ctx context.Context, id string) (BookingDetails, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT b.id, b.slot_id, b.student_id, b.status, b.created_at, b.updated_at,
		       t.email, s.email, sl.starts_at, sl.ends_at
		FROM bookings b
		JOIN booking_slots sl ON sl.id = b.slot_id
		JOIN users t ON t.id = sl.teacher_id
		JOIN users s ON s.id = b.student_id
		WHERE b.id = $1`, id)
	var d BookingDetails
	if err := row.Scan(&d.ID, &d.SlotID, &d.StudentID, &d.Status, &d.CreatedAt, &d.UpdatedAt,
		&d.TeacherEmail, &d.StudentEmail, &d.StartsAt, &d.EndsAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return BookingDetails{}, ErrNotFound
		}
		return BookingDetails{}, err
	}
	return d, nil
}

func (r *Repository) BookingsByUser(ctx context.Context, userID string) ([]BookingDetails, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT b.id, b.slot_id, b.student_id, b.status, b.created_at, b.updated_at,
		       t.email, s.email, sl.starts_at, sl.ends_at
		FROM bookings b
		JOIN booking_slots sl ON sl.id = b.slot_id
		JOIN users t ON t.id = sl.teacher_id
		JOIN users s ON s.id = b.student_id
		WHERE b.student_id = $1 OR sl.teacher_id = $1
		ORDER BY sl.starts_at`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []BookingDetails{}
	for rows.Next() {
		var d BookingDetails
		if err := rows.Scan(&d.ID, &d.SlotID, &d.StudentID, &d.Status, &d.CreatedAt, &d.UpdatedAt,
			&d.TeacherEmail, &d.StudentEmail, &d.StartsAt, &d.EndsAt); err != nil {
			return nil, err
		}
		list = append(list, d)
	}
	return list, rows.Err()
}
