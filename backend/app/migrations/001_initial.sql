CREATE TABLE users (id TEXT PRIMARY KEY, mode TEXT NOT NULL);
INSERT INTO users VALUES ('local-demo', 'local-single-user');
CREATE TABLE media (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
    filename TEXT NOT NULL UNIQUE, mime TEXT NOT NULL, created_at TEXT NOT NULL,
    recognition TEXT, claimed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE clothes (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
    name TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('上衣','下装','鞋','帽子','外套','配饰','袜子','连衣裙','其他')),
    color TEXT NOT NULL, image_ref TEXT NOT NULL REFERENCES media(id),
    recognition_status TEXT NOT NULL, recognition_provider TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);
CREATE TABLE outfits (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
    style TEXT NOT NULL, created_at TEXT NOT NULL, idempotency_key TEXT NOT NULL,
    payload_hash TEXT NOT NULL, UNIQUE(owner_id, idempotency_key)
);
CREATE TABLE outfit_items (
    outfit_id TEXT NOT NULL REFERENCES outfits(id), clothing_id TEXT NOT NULL REFERENCES clothes(id),
    name TEXT NOT NULL, category TEXT NOT NULL, color TEXT NOT NULL,
    image_ref TEXT NOT NULL REFERENCES media(id), position INTEGER NOT NULL,
    PRIMARY KEY(outfit_id, clothing_id)
);
CREATE TABLE stories (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
    outfit_id TEXT NOT NULL UNIQUE REFERENCES outfits(id),
    title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '',
    date TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE tryon_tasks (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id), outfit_id TEXT NOT NULL REFERENCES outfits(id),
    status TEXT NOT NULL CHECK(status IN ('pending','processing','succeeded','failed')),
    provider TEXT NOT NULL, is_mock INTEGER NOT NULL,
    result_ref TEXT REFERENCES media(id), error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE stylist_sessions (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL
);
CREATE TABLE chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL REFERENCES stylist_sessions(id),
    role TEXT NOT NULL CHECK(role IN ('user','assistant')), content TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX clothes_owner ON clothes(owner_id, deleted_at);
CREATE INDEX outfits_owner ON outfits(owner_id, created_at);
CREATE INDEX items_clothing ON outfit_items(clothing_id);
CREATE INDEX tasks_outfit ON tryon_tasks(outfit_id, created_at);
CREATE INDEX messages_session ON chat_messages(session_id, id);
