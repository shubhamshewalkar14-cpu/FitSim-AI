"""Shared account initialization, UTC serialization and SQLite write coordination."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from app.db.models import Profile, UserPreference


def _utc(value: datetime) -> str:
    # SQLite returns naive datetimes for UTC columns.
    return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).isoformat()


def _serialize_sqlite_write(db: Session):
    # Acquire SQLite's write reservation before read/modify/write and retry checks.
    # PostgreSQL uses row locking below; this does not change its transactions.
    if db.get_bind().dialect.name == 'sqlite':
        db.execute(text('BEGIN IMMEDIATE'))


def _ensure_profile(db: Session, user_id: uuid.UUID) -> Profile:
    query = db.query(Profile).options(joinedload(Profile.preferences)).filter(Profile.id == user_id)
    profile = query.first()
    if profile and profile.preferences:
        return profile
    try:
        if not profile:
            profile = Profile(id=user_id, email=f"user-{user_id}@fitsim.local", full_name="FitSim Athlete")
            db.add(profile)
            db.flush()
        db.add(UserPreference(
            user_id=user_id,
            available_equipment=["bodyweight", "dumbbell"],
            preferred_days=["Mon", "Wed", "Fri"],
            session_duration_minutes=45,
            exercise_preferences=[],
            physical_limitations="",
        ))
        db.commit()
        db.refresh(profile)
        return profile
    except IntegrityError:
        # Another first-login request may have inserted the profile and preferences.
        db.rollback()
        winner = query.first()
        if not winner or not winner.preferences:
            raise
        return winner
