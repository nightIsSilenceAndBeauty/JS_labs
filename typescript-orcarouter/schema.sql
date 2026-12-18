CREATE TABLE IF NOT EXISTS accounts (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE TABLE IF NOT EXISTS chat_turns (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  question text NOT NULL,
  answer text NOT NULL,
  sources text[] NOT NULL
);

CREATE INDEX IF NOT EXISTS chat_turns_owner_order ON chat_turns (user_id, id DESC);

CREATE TABLE IF NOT EXISTS notes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  search_words text[] GENERATED ALWAYS AS (
    tsvector_to_array(to_tsvector('russian', title || ' ' || body))
  ) STORED
);

CREATE INDEX IF NOT EXISTS notes_owner ON notes (user_id);
