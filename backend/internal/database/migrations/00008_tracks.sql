-- +goose Up
CREATE TABLE tracks (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug        TEXT NOT NULL UNIQUE,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    level       TEXT NOT NULL DEFAULT 'beginner'
                CHECK (level IN ('beginner', 'intermediate', 'advanced')),
    position    INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE courses
    ADD COLUMN track_id UUID REFERENCES tracks (id) ON DELETE SET NULL;

CREATE INDEX idx_courses_track ON courses (track_id, position);

-- +goose Down
DROP INDEX IF EXISTS idx_courses_track;
ALTER TABLE courses DROP COLUMN track_id;
DROP TABLE IF EXISTS tracks;
