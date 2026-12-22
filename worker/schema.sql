CREATE TABLE IF NOT EXISTS state (
  id TEXT PRIMARY KEY,      -- SHA-256 of the user's sync code
  body TEXT NOT NULL,       -- JSON: {days, dayTs, tasks, tasksTs, v}
  updated INTEGER NOT NULL  -- ms since epoch
);
