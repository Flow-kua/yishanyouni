ALTER TABLE tryon_tasks ADD COLUMN gender TEXT CHECK (gender IN ('female', 'male'));
ALTER TABLE tryon_tasks ADD COLUMN clothing_ids TEXT;
