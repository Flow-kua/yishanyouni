CREATE TABLE public_wardrobe (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('clothing', 'outfit')),
    title TEXT NOT NULL,
    category TEXT,
    color TEXT,
    owner_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);
