-- +goose Up
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE booking_slots (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    starts_at  TIMESTAMPTZ NOT NULL,
    ends_at    TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at),
    EXCLUDE USING gist (teacher_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
);

CREATE TABLE bookings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot_id     UUID NOT NULL REFERENCES booking_slots (id) ON DELETE CASCADE,
    student_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status      TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'confirmed', 'cancelled')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (slot_id)
);

CREATE INDEX idx_booking_slots_teacher ON booking_slots (teacher_id, starts_at);
CREATE INDEX idx_bookings_student ON bookings (student_id, status);

-- +goose Down
DROP INDEX IF EXISTS idx_bookings_student;
DROP INDEX IF EXISTS idx_booking_slots_teacher;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS booking_slots;
