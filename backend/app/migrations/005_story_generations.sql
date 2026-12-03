CREATE TABLE story_generations (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id),
    story_id TEXT NOT NULL REFERENCES stories(id),
    status TEXT NOT NULL CHECK(status IN ('pending','processing','succeeded','failed')),
    provider TEXT NOT NULL,
    is_mock INTEGER NOT NULL,
    title TEXT,
    content TEXT,
    card_image_ref TEXT REFERENCES media(id),
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX story_generations_story ON story_generations(story_id, created_at);
