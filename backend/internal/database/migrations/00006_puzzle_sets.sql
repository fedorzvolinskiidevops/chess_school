-- +goose Up
CREATE TABLE puzzle_sets (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title      TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE puzzles
    ADD COLUMN set_id UUID REFERENCES puzzle_sets (id) ON DELETE SET NULL,
    ADD COLUMN opponent_moves TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX idx_puzzles_set ON puzzles (set_id, created_at);

-- +goose Down
DROP INDEX IF EXISTS idx_puzzles_set;
ALTER TABLE puzzles
    DROP COLUMN opponent_moves,
    DROP COLUMN set_id;
DROP TABLE IF EXISTS puzzle_sets;
