from sqlalchemy.orm import Session
from app.db.models import Exercise, ExerciseAnimation, ExerciseMuscle, MuscleGroup
from app.db.seed_data import EXERCISES_SEED, MUSCLE_GROUPS_SEED
from app.db.session import Base, SessionLocal, engine


def seed_database(db: Session) -> None:
    muscle_by_slug = {}
    for mg in MUSCLE_GROUPS_SEED:
        existing = db.query(MuscleGroup).filter(MuscleGroup.slug == mg["slug"]).first()
        if not existing:
            existing = MuscleGroup(**mg)
            db.add(existing)
            db.flush()
        muscle_by_slug[mg["slug"]] = existing

    for ex_data in EXERCISES_SEED:
        existing_ex = db.query(Exercise).filter(Exercise.slug == ex_data["slug"]).first()
        if existing_ex:
            continue
        anim_data = ex_data["animation"]
        exercise = Exercise(
            slug=ex_data["slug"],
            name=ex_data["name"],
            description=ex_data["description"],
            difficulty=ex_data["difficulty"],
            equipment=ex_data["equipment"],
            movement_pattern=ex_data["movement_pattern"],
            is_unilateral=ex_data["is_unilateral"],
            is_bodyweight=ex_data["is_bodyweight"],
            instructions=ex_data["instructions"],
            common_mistakes=ex_data["common_mistakes"],
            breathing_guidance=ex_data["breathing_guidance"],
            safety_considerations=ex_data["safety_considerations"],
            alternatives=ex_data["alternatives"],
            pose_config=ex_data["pose_config"],
        )
        db.add(exercise)
        db.flush()

        for m_slug in ex_data["primary_muscles"]:
            if m_slug in muscle_by_slug:
                db.add(
                    ExerciseMuscle(
                        exercise_id=exercise.id,
                        muscle_group_id=muscle_by_slug[m_slug].id,
                        role="primary",
                    )
                )
        for m_slug in ex_data["secondary_muscles"]:
            if m_slug in muscle_by_slug:
                db.add(
                    ExerciseMuscle(
                        exercise_id=exercise.id,
                        muscle_group_id=muscle_by_slug[m_slug].id,
                        role="secondary",
                    )
                )

        db.add(ExerciseAnimation(exercise_id=exercise.id, **anim_data))

    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    try:
        seed_database(session)
        print(f"Seeded {len(MUSCLE_GROUPS_SEED)} muscle groups and {len(EXERCISES_SEED)} exercises.")
    finally:
        session.close()
