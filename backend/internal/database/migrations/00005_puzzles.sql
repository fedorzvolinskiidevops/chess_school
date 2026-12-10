-- +goose Up
CREATE TABLE puzzles (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT NOT NULL,
    fen         TEXT NOT NULL,
    solution    TEXT[] NOT NULL,
    theme       TEXT NOT NULL,
    difficulty  INTEGER NOT NULL,
    created_by  UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (difficulty BETWEEN 1 AND 10),
    CHECK (cardinality(solution) > 0)
);

CREATE TABLE puzzle_attempts (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    puzzle_id  UUID NOT NULL REFERENCES puzzles (id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    moves      TEXT[] NOT NULL,
    status     TEXT NOT NULL CHECK (status IN ('solved', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (cardinality(moves) > 0)
);

CREATE INDEX idx_puzzles_theme_difficulty ON puzzles (theme, difficulty);
CREATE INDEX idx_puzzle_attempts_user ON puzzle_attempts (user_id, created_at);
CREATE INDEX idx_puzzle_attempts_puzzle ON puzzle_attempts (puzzle_id, status);

-- +goose Down
DROP INDEX IF EXISTS idx_puzzle_attempts_puzzle;
DROP INDEX IF EXISTS idx_puzzle_attempts_user;
DROP INDEX IF EXISTS idx_puzzles_theme_difficulty;
DROP TABLE IF EXISTS puzzle_attempts;
DROP TABLE IF EXISTS puzzles;
