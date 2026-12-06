ALTER TABLE public_wardrobe ADD COLUMN is_tryon INTEGER NOT NULL DEFAULT 0 CHECK (is_tryon IN (0, 1));
