CREATE TABLE IF NOT EXISTS kingdoms (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resources JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(resources) = 'object'),
  buildings JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(buildings) = 'array'),
  population JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(population) = 'object'),
  turn INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  events JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(events) = 'array')
);
