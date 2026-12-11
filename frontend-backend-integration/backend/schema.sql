CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  registration_hash text UNIQUE
);

CREATE TABLE IF NOT EXISTS sessions (
  refresh_hash text PRIMARY KEY,
  access_hash text UNIQUE NOT NULL,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  access_expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz NOT NULL
);
