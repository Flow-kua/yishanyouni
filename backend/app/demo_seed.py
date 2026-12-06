import hashlib
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from uuid import NAMESPACE_URL, uuid5

from .config import OWNER
from .schemas import ClothingCreate

ASSETS = Path(__file__).resolve().with_name("demo_wardrobe")
VERSION = "wardrobe-v1"


def load_demo_wardrobe(db, media_dir, timestamp):
    db.execute("BEGIN IMMEDIATE")
    if db.execute("SELECT 1 FROM demo_seed_runs WHERE version=?", (VERSION,)).fetchone():
        return

    items = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    existing = db.execute(
        "SELECT DISTINCT m.filename FROM clothes c JOIN media m ON m.id=c.image_ref WHERE c.owner_id=?",
        (OWNER,),
    )
    existing_photos = {
        hashlib.sha256(path.read_bytes()).hexdigest()
        for row in existing
        if (path := media_dir / row["filename"]).is_file()
    }
    for item in items:
        photo = (ASSETS / item["photo"]).resolve()
        if photo.parent != ASSETS or photo.suffix != ".jpg":
            raise ValueError("演示衣橱的图片路径无效")
        content = photo.read_bytes()
        photo_hash = hashlib.sha256(content).hexdigest()
        if photo_hash in existing_photos:
            continue

        photo_id = uuid5(NAMESPACE_URL, f"yishanyouni/{VERSION}/media/{photo_hash}").hex
        clothing_id = uuid5(NAMESPACE_URL, f"yishanyouni/{VERSION}/clothes/{photo_hash}").hex
        body = ClothingCreate(image_ref=photo_id, **item["attributes"])
        attributes = body.model_dump(exclude={"image_ref"})
        status = item["recognition_status"]
        provider = item["recognition_provider"]
        recognition = json.dumps(
            {"status": status, "provider": provider, "is_mock": provider == "mock", "suggestions": attributes, "error": None},
            ensure_ascii=False,
        )

        destination = media_dir / f"{photo_id}.jpg"
        if destination.exists():
            if destination.read_bytes() != content:
                raise RuntimeError("演示衣橱图片与现有文件冲突")
        else:
            with NamedTemporaryFile(dir=media_dir, delete=False) as temporary:
                temp_path = Path(temporary.name)
                try:
                    temporary.write(content)
                    temporary.close()
                    temp_path.replace(destination)
                finally:
                    temp_path.unlink(missing_ok=True)

        db.execute(
            "INSERT INTO media (id, owner_id, filename, mime, created_at, recognition, claimed)"
            " VALUES (?, ?, ?, 'image/jpeg', ?, ?, 1)",
            (photo_id, OWNER, destination.name, timestamp, recognition),
        )
        for key in ("style", "season", "occasion"):
            if attributes[key] is not None:
                attributes[key] = json.dumps(attributes[key], ensure_ascii=False)
        db.execute(
            """INSERT INTO clothes (
                   id, owner_id, image_ref, recognition_status, recognition_provider, created_at, updated_at,
                   name, category, color, material, pattern, style, season, occasion, fit, color_group
               ) VALUES (
                   :id, :owner_id, :image_ref, :status, :provider, :timestamp, :timestamp,
                   :name, :category, :color, :material, :pattern, :style, :season, :occasion, :fit, :color_group
               )""",
            dict(attributes, id=clothing_id, owner_id=OWNER, image_ref=photo_id,
                 status=status, provider=provider, timestamp=timestamp),
        )
        existing_photos.add(photo_hash)

    db.execute("INSERT INTO demo_seed_runs VALUES (?, ?)", (VERSION, timestamp))
