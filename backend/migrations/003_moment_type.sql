ALTER TABLE moments
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'post'
  CHECK (type IN ('moment', 'post'));

CREATE INDEX IF NOT EXISTS moments_type_feed_idx
  ON moments(type, visibility, created_at DESC);
