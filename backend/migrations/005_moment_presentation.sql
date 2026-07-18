ALTER TABLE moments
  ADD COLUMN IF NOT EXISTS location text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS location_scope text NOT NULL DEFAULT 'nearby',
  ADD COLUMN IF NOT EXISTS media_label text,
  ADD COLUMN IF NOT EXISTS music text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS music_uri text,
  ADD COLUMN IF NOT EXISTS music_start double precision;
