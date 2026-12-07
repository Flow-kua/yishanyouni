import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from .demo_seed import load_demo_wardrobe


def uid():
    return uuid4().hex


def now():
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def connect(settings):
    db = sqlite3.connect(settings.db_path, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize(settings):
    settings.media_dir.mkdir(parents=True, exist_ok=True)
    with connect(settings) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)")
        for path in sorted((Path(__file__).parent / "migrations").glob("*.sql")):
            if db.execute("SELECT 1 FROM schema_migrations WHERE version=?", (path.name,)).fetchone():
                continue
            # 数据定义、初始数据和版本记录作为同一事务写入。
            try:
                db.executescript("BEGIN IMMEDIATE;\n" + path.read_text(encoding="utf-8"))
                db.execute("INSERT INTO schema_migrations VALUES (?, ?)", (path.name, now()))
                db.commit()
            except Exception:
                db.rollback()
                raise
        if settings.enable_server_demo and settings.seed_demo_wardrobe:
            load_demo_wardrobe(db, settings.media_dir, now())
        db.execute("UPDATE public_tryon_jobs SET status='failed', error='服务重启中断了试衣，请重试' WHERE status IN ('pending','processing')")
        db.execute("UPDATE tryon_tasks SET status='failed', error='服务重启中断了任务，请重试', updated_at=? WHERE status IN ('pending','processing')", (now(),))
        db.execute("UPDATE story_generations SET status='failed', error='服务重启中断了生成，请重试', updated_at=? WHERE status IN ('pending','processing')", (now(),))
