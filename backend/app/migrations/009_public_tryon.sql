CREATE TABLE public_tryon_jobs (
    publication_id TEXT PRIMARY KEY REFERENCES public_wardrobe(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'succeeded', 'failed')),
    gender TEXT NOT NULL CHECK (gender IN ('female', 'male')),
    result_id TEXT,
    error TEXT
);
