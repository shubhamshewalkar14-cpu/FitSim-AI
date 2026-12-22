"""Explicit migration for old stock animation metadata. Does not modify workout history."""
import argparse
from app.db.models import Exercise
from app.db.seed_data import ANIMATIONS_V2
from app.db.session import SessionLocal


def upgrade(db, apply=False):
    pending = []
    for exercise in db.query(Exercise).all():
        row, slug = exercise.animation, exercise.slug
        if not row or slug not in ANIMATIONS_V2 or row.asset_status != "procedural_demo":
            continue
        if row.glb_model_path != f"/assets/models/{slug.replace('-', '_')}.glb":
            continue  # Preserve custom model paths.
        pending.append(slug)
        if apply:
            for key, value in ANIMATIONS_V2[slug].items():
                setattr(row, key, value)
    if apply:
        db.commit()
    return sorted(pending)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    with SessionLocal() as db:
        print("Applied v2:" if args.apply else "Preview v2:", upgrade(db, args.apply))
