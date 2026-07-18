ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_private boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS message_requests boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS discoverable boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS mood text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS aura_colors jsonb,
  ADD COLUMN IF NOT EXISTS theme text,
  ADD COLUMN IF NOT EXISTS font_family text;

CREATE TABLE IF NOT EXISTS profile_shelves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  icon text NOT NULL CHECK (char_length(icon) <= 40),
  position integer NOT NULL CHECK (position >= 0 AND position < 100),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  detail text NOT NULL DEFAULT '' CHECK (char_length(detail) <= 240),
  UNIQUE(profile_id, position)
);

CREATE TABLE IF NOT EXISTS composer_drafts (
  profile_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  draft jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hidden_moments (
  moment_id uuid NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(moment_id, profile_id)
);

CREATE TABLE IF NOT EXISTS moment_views (
  moment_id uuid NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(moment_id, profile_id)
);

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (char_length(reaction) <= 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(message_id, profile_id)
);
