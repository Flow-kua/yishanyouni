PRAGMA defer_foreign_keys=ON;

CREATE TABLE clothes_new (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('上衣','下装','鞋','帽子','外套','配饰','袜子','连衣裙','其他')),
    sub_category TEXT,
    color TEXT NOT NULL,
    image_ref TEXT NOT NULL REFERENCES media(id),
    recognition_status TEXT NOT NULL,
    recognition_provider TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    material TEXT,
    pattern TEXT,
    style TEXT,
    season TEXT,
    occasion TEXT,
    fit TEXT,
    color_group TEXT
);

INSERT INTO clothes_new (id, owner_id, name, category, color, image_ref, recognition_status, recognition_provider, created_at, updated_at, deleted_at, material, pattern, style, season, occasion, fit, color_group)
    SELECT id, owner_id, name,
           CASE category WHEN '裤子' THEN '下装' ELSE category END,
           color, image_ref, recognition_status, recognition_provider, created_at, updated_at, deleted_at,
           material, pattern, style, season, occasion, fit, color_group
    FROM clothes;

DROP TABLE clothes;
ALTER TABLE clothes_new RENAME TO clothes;
CREATE INDEX clothes_owner ON clothes(owner_id, deleted_at);

PRAGMA defer_foreign_keys=OFF;
