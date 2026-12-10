CREATE TABLE IF NOT EXISTS trade_requests (
  id SERIAL PRIMARY KEY,
  sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  details JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(details) = 'object'),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (sender_user_id <> receiver_user_id)
);

CREATE INDEX IF NOT EXISTS trade_requests_receiver_status_created_idx
  ON trade_requests (receiver_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS trade_requests_sender_status_created_idx
  ON trade_requests (sender_user_id, status, created_at DESC);
