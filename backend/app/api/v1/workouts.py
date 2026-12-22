"""Workout history and idempotent write endpoints."""
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from app.api.v1.dependencies import _ensure_profile, _serialize_sqlite_write, _utc
from app.core.security import verify_supabase_jwt
from app.db.models import Exercise, PersonalRecord, Profile, WorkoutDay, WorkoutPlan, WorkoutSession, WorkoutSet
from app.db.session import get_db
from app.schemas.fitness import SessionCompleteRequest, SessionCreateRequest, SetCreateRequest

router = APIRouter()


@router.post("/workout-sessions", status_code=status.HTTP_201_CREATED)
def create_workout_session(
    payload: SessionCreateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    _serialize_sqlite_write(db)
    _ensure_profile(db, user_id)
    db.query(Profile).filter(Profile.id == user_id).with_for_update().first()
    if payload.plan_id:
        plan = db.query(WorkoutPlan).filter(WorkoutPlan.id == payload.plan_id, WorkoutPlan.user_id == user_id).first()
        if not plan:
            raise HTTPException(status_code=404, detail="Workout plan not found.")
    if payload.day_id:
        day = db.query(WorkoutDay).join(WorkoutPlan).filter(WorkoutDay.id == payload.day_id, WorkoutPlan.user_id == user_id).first()
        if not day or day.plan_id != payload.plan_id:
            raise HTTPException(status_code=422, detail="Day must belong to the selected plan.")
    existing = db.get(WorkoutSession, payload.id) if payload.id else None
    if existing:
        if (existing.user_id != user_id or existing.title != payload.title
                or existing.plan_id != payload.plan_id or existing.day_id != payload.day_id):
            raise HTTPException(status_code=409, detail="Session identifier conflict.")
        return {"id": str(existing.id), "title": existing.title, "status": existing.status, "started_at": _utc(existing.started_at)}
    session = WorkoutSession(
        started_at=payload.started_at or datetime.now(timezone.utc),
        id=payload.id or uuid.uuid4(),
        user_id=user_id,
        plan_id=payload.plan_id,
        day_id=payload.day_id,
        title=payload.title,
        status="in_progress",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return {
        "id": str(session.id),
        "title": session.title,
        "status": session.status,
        "started_at": _utc(session.started_at),
    }


@router.get("/workout-sessions")
def list_workout_sessions(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(WorkoutSession)
        .options(joinedload(WorkoutSession.sets))
        .filter(WorkoutSession.user_id == user_id)
        .order_by(WorkoutSession.started_at.desc(), WorkoutSession.id)
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": str(s.id),
            "plan_id": str(s.plan_id) if s.plan_id else None,
            "day_id": str(s.day_id) if s.day_id else None,
            "notes": s.notes,
            "title": s.title,
            "status": s.status,
            "started_at": _utc(s.started_at),
            "completed_at": _utc(s.completed_at) if s.completed_at else None,
            "duration_seconds": s.duration_seconds,
            "perceived_difficulty": s.perceived_difficulty,
            "total_volume_kg": s.total_volume_kg,
            "sets": [
                {
                    "id": str(st.id),
                    "exercise_slug": st.exercise_slug,
                    "set_number": st.set_number,
                    "reps": st.reps,
                    "duration_seconds": st.duration_seconds,
                    "completed_at": _utc(st.completed_at),
                    "weight_kg": st.weight_kg,
                    "rpe": st.rpe,
                    "tracking_source": st.tracking_source,
                }
                for st in s.sets
            ],
        }
        for s in sessions
    ]


@router.post("/workout-sessions/{session_id}/sets", status_code=status.HTTP_201_CREATED)
def log_session_set(
    session_id: uuid.UUID,
    payload: SetCreateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    _serialize_sqlite_write(db)
    # Serialize this account's PR decisions on PostgreSQL.
    db.query(Profile).filter(Profile.id == user_id).with_for_update().first()
    session = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found.")

    existing_set = db.get(WorkoutSet, payload.id) if payload.id else None
    if existing_set:
        if (existing_set.user_id != user_id or existing_set.session_id != session_id
                or existing_set.exercise_slug != payload.exercise_slug
                or existing_set.reps != payload.reps or existing_set.weight_kg != payload.weight_kg
                or existing_set.set_number != payload.set_number
                or existing_set.duration_seconds != payload.duration_seconds
                or existing_set.rpe != payload.rpe or existing_set.tracking_source != payload.tracking_source):
            raise HTTPException(status_code=409, detail="Set identifier conflict.")
        return {"id": str(existing_set.id), "total_volume_kg": session.total_volume_kg}
    if session.status in ("completed", "abandoned"):
        raise HTTPException(status_code=409, detail="Cannot append to a finished workout.")
    if not db.query(Exercise).filter(Exercise.slug == payload.exercise_slug).first():
        raise HTTPException(status_code=422, detail="Unknown exercise.")
    w_set = WorkoutSet(
        completed_at=payload.completed_at or datetime.now(timezone.utc),
        id=payload.id or uuid.uuid4(),
        session_id=session.id,
        user_id=user_id,
        exercise_slug=payload.exercise_slug,
        set_number=payload.set_number,
        reps=payload.reps,
        duration_seconds=payload.duration_seconds,
        weight_kg=payload.weight_kg,
        rpe=payload.rpe,
        tracking_source=payload.tracking_source,
    )
    db.add(w_set)
    # Atomic SQL increment, and acquire the write lock before reading PR state.
    db.query(WorkoutSession).filter(WorkoutSession.id == session_id).update(
        {WorkoutSession.total_volume_kg: WorkoutSession.total_volume_kg + round(payload.reps * payload.weight_kg, 2)},
        synchronize_session="fetch",
    )

    # Update Personal Record if weighted set achieves higher Epley e1RM
    if payload.weight_kg > 0 and payload.reps > 0:
        e1rm = round(payload.weight_kg if payload.reps == 1 else payload.weight_kg * (1 + min(payload.reps, 15) / 30), 1)
        existing_pr = (
            db.query(PersonalRecord)
            .filter(
                PersonalRecord.user_id == user_id,
                PersonalRecord.exercise_slug == payload.exercise_slug,
            )
            .first()
        )
        if not existing_pr:
            db.add(
                PersonalRecord(
                    user_id=user_id,
                    exercise_slug=payload.exercise_slug,
                    best_weight_kg=payload.weight_kg,
                    best_reps=payload.reps,
                    achieved_at=w_set.completed_at,
                    estimated_1rm_kg=e1rm,
                )
            )
        elif e1rm > existing_pr.estimated_1rm_kg:
            existing_pr.best_weight_kg = payload.weight_kg
            existing_pr.best_reps = payload.reps
            existing_pr.estimated_1rm_kg = e1rm
            existing_pr.achieved_at = w_set.completed_at

    db.commit()
    db.refresh(w_set)
    return {"id": str(w_set.id), "total_volume_kg": session.total_volume_kg}


@router.post("/workout-sessions/{session_id}/complete")
def complete_workout_session(
    session_id: uuid.UUID,
    payload: SessionCompleteRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    _serialize_sqlite_write(db)
    db.query(Profile).filter(Profile.id == user_id).with_for_update().first()
    session = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found.")

    if session.status == "completed":
        return {"id": str(session.id), "status": session.status,
                "total_volume_kg": session.total_volume_kg, "duration_seconds": session.duration_seconds}

    if session.status == "abandoned":
        raise HTTPException(status_code=409, detail="An abandoned workout cannot be completed.")

    session.status = "completed"
    session.completed_at = payload.completed_at or datetime.now(timezone.utc)
    session.duration_seconds = payload.duration_seconds
    session.perceived_difficulty = payload.perceived_difficulty
    session.notes = payload.notes
    db.commit()
    return {
        "id": str(session.id),
        "status": session.status,
        "total_volume_kg": session.total_volume_kg,
        "duration_seconds": session.duration_seconds,
    }


@router.post("/workout-sessions/{session_id}/abandon")
def abandon_workout_session(
    session_id: uuid.UUID,
    payload: SessionCompleteRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    _serialize_sqlite_write(db)
    db.query(Profile).filter(Profile.id == user_id).with_for_update().first()
    session = db.query(WorkoutSession).filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found.")
    if session.status == "completed":
        raise HTTPException(status_code=409, detail="A completed workout cannot be abandoned.")
    if session.status == "abandoned":
        return {"id": str(session.id), "status": session.status}
    session.status = "abandoned"
    session.duration_seconds = payload.duration_seconds
    db.commit()
    return {"id": str(session.id), "status": session.status}
