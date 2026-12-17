CREATE TABLE telegram_updates (
  update_id INTEGER PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('processing', 'processed', 'failed')),
  claim_token TEXT NOT NULL,
  claimed_at INTEGER NOT NULL,
  processed_at INTEGER
);

CREATE INDEX idx_telegram_updates_processed_at
  ON telegram_updates(processed_at)
  WHERE processed_at IS NOT NULL;
