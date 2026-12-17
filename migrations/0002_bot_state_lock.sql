CREATE TABLE bot_state_lock (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  claim_token TEXT NOT NULL,
  claimed_at INTEGER NOT NULL
);
