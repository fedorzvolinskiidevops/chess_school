-- +goose Up
CREATE TABLE banners (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT NOT NULL,
    image_url   TEXT NOT NULL,
    target_url  TEXT NOT NULL,
    weight      INTEGER NOT NULL DEFAULT 1,
    is_active   BOOLEAN NOT NULL DEFAULT true,
    impressions BIGINT NOT NULL DEFAULT 0,
    clicks      BIGINT NOT NULL DEFAULT 0,
    created_by  UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (weight BETWEEN 1 AND 100),
    CHECK (impressions >= 0),
    CHECK (clicks >= 0)
);

CREATE INDEX idx_banners_active ON banners (is_active, weight);

-- +goose Down
DROP INDEX IF EXISTS idx_banners_active;
DROP TABLE IF EXISTS banners;
