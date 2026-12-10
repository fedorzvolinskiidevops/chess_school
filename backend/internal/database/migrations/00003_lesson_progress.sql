-- +goose Up
CREATE TABLE lesson_progress (
    user_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    lesson_id       UUID NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'in_progress'
                    CHECK (status IN ('in_progress', 'completed')),
    player_position INT NOT NULL DEFAULT 0,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, lesson_id)
);

CREATE INDEX idx_lesson_progress_user ON lesson_progress (user_id, updated_at DESC);

-- +goose Down
DROP INDEX IF EXISTS idx_lesson_progress_user;
DROP TABLE IF EXISTS lesson_progress;
