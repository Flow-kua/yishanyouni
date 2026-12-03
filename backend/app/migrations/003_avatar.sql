CREATE TABLE avatar_configs (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL UNIQUE REFERENCES users(id), config TEXT NOT NULL, updated_at TEXT NOT NULL);
