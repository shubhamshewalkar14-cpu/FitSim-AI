import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from app.core.config import Settings, get_settings
from app.core.security import check_rate_limit, rate_limit_dependency, verify_supabase_jwt
from app.db.models import (
    AiConversation,
    AiMessage,
    BodyMeasurement,
    Exercise,
    ExerciseMuscle,
    MuscleGroup,
    PersonalRecord,
    PoseSessionSummary,
    Profile,
    UserPreference,
    WorkoutDay,
    WorkoutPlan,
    WorkoutPlanExercise,
    WorkoutSession,
    WorkoutSet,
)
from app.db.seed import seed_database
from app.db.session import get_db
from app.schemas.fitness import (
    BodyMeasurementCreateRequest,
    CoachChatRequest,
    CoachChatResponse,
    PlanGenerateRequest,
    PlanUpdateRequest,
    PoseSummaryCreateRequest,
    ProfileResponse,
    ProfileUpdate,
    SessionCompleteRequest,
    SessionCreateRequest,
    SetCreateRequest,
)
from app.services.coach import generate_coach_reply
from app.services.recommendation import build_deterministic_plan

router = APIRouter(dependencies=[Depends(rate_limit_dependency)])


def _ensure_profile(db: Session, user_id: uuid.UUID) -> Profile:
    profile = (
        db.query(Profile)
        .options(joinedload(Profile.preferences))
        .filter(Profile.id == user_id)
        .first()
    )
    if profile:
        if not profile.preferences:
            pref = UserPreference(
                user_id=profile.id,
                available_equipment=["bodyweight", "dumbbell"],
                preferred_days=["Mon", "Wed", "Fri"],
                session_duration_minutes=45,
                exercise_preferences=[],
                physical_limitations="",
            )
            db.add(pref)
            db.commit()
            db.refresh(profile)
        return profile

    profile = Profile(
        id=user_id,
        email=f"user-{str(user_id)[:8]}@fitsim.local",
        full_name="FitSim Athlete",
    )
    db.add(profile)
    db.flush()
    db.add(
        UserPreference(
            user_id=profile.id,
            available_equipment=["bodyweight", "dumbbell"],
            preferred_days=["Mon", "Wed", "Fri"],
            session_duration_minutes=45,
            exercise_preferences=[],
            physical_limitations="",
        )
    )
    db.commit()
    db.refresh(profile)
    return profile


def _serialize_exercise(ex: Exercise) -> Dict[str, Any]:
    primary = [m.muscle_group.slug for m in ex.muscles if m.role == "primary"]
    secondary = [m.muscle_group.slug for m in ex.muscles if m.role == "secondary"]
    return {
        "id": str(ex.id),
        "slug": ex.slug,
        "name": ex.name,
        "description": ex.description,
        "difficulty": ex.difficulty,
        "equipment": ex.equipment,
        "primary_muscles": primary,
        "secondary_muscles": secondary,
        "movement_pattern": ex.movement_pattern,
        "is_unilateral": ex.is_unilateral,
        "is_bodyweight": ex.is_bodyweight,
        "instructions": ex.instructions,
        "common_mistakes": ex.common_mistakes,
        "breathing_guidance": ex.breathing_guidance,
        "safety_considerations": ex.safety_considerations,
        "alternatives": ex.alternatives,
        "pose_config": ex.pose_config,
    }


def _serialize_plan(plan: WorkoutPlan) -> Dict[str, Any]:
    sorted_days = sorted(plan.days, key=lambda d: d.day_index)
    return {
        "id": str(plan.id),
        "name": plan.name,
        "split_type": plan.split_type,
        "goal": plan.goal,
        "experience_level": plan.experience_level,
        "days_per_week": plan.days_per_week,
        "rationale": plan.rationale,
        "progression_rule": plan.progression_rule,
        "is_active": plan.is_active,
        "created_at": plan.created_at.isoformat(),
        "days": [
            {
                "id": str(d.id),
                "day_index": d.day_index,
                "day_name": d.day_name,
                "title": d.title,
                "is_rest_day": d.is_rest_day,
                "warmup_guidance": d.warmup_guidance,
                "estimated_minutes": d.estimated_minutes,
                "exercises": [
                    {
                        "id": str(pe.id),
                        "exercise_slug": pe.exercise_slug,
                        "order_index": pe.order_index,
                        "sets": pe.sets,
                        "rep_range": pe.rep_range,
                        "target_reps": pe.target_reps,
                        "rest_seconds": pe.rest_seconds,
                        "intensity_guidance": pe.intensity_guidance,
                        "target_muscles": pe.target_muscles,
                        "alternatives": pe.alternatives,
                        "progression_note": pe.progression_note,
                    }
                    for pe in sorted(d.exercises, key=lambda x: x.order_index)
                ],
            }
            for d in sorted_days
        ],
    }


@router.get("/health")
def health_check():
    return {"status": "ok", "service": "fitsim-ai-api"}


@router.get("/profile", response_model=ProfileResponse)
def get_profile(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    profile = _ensure_profile(db, user_id)
    prefs = profile.preferences
    return ProfileResponse(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        age=profile.age,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        fitness_goal=profile.fitness_goal,
        experience_level=profile.experience_level,
        onboarding_completed=profile.onboarding_completed,
        available_equipment=prefs.available_equipment if prefs else [],
        preferred_days=prefs.preferred_days if prefs else [],
        session_duration_minutes=prefs.session_duration_minutes if prefs else 45,
        exercise_preferences=prefs.exercise_preferences if prefs else [],
        physical_limitations=prefs.physical_limitations if prefs else "",
    )


@router.put("/profile", response_model=ProfileResponse)
def update_profile(
    payload: ProfileUpdate,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    profile = _ensure_profile(db, user_id)
    prefs = profile.preferences

    for field in (
        "email",
        "full_name",
        "age",
        "height_cm",
        "weight_kg",
        "fitness_goal",
        "experience_level",
        "onboarding_completed",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(profile, field, val)

    if prefs:
        for pref_field in (
            "available_equipment",
            "preferred_days",
            "session_duration_minutes",
            "exercise_preferences",
            "physical_limitations",
        ):
            val = getattr(payload, pref_field)
            if val is not None:
                setattr(prefs, pref_field, val)

    db.commit()
    db.refresh(profile)
    return get_profile(user_id=user_id, db=db)


@router.get("/profile/export")
def export_user_data(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    profile = _ensure_profile(db, user_id)
    prefs = profile.preferences
    plans = (
        db.query(WorkoutPlan)
        .options(joinedload(WorkoutPlan.days).joinedload(WorkoutDay.exercises))
        .filter(WorkoutPlan.user_id == user_id)
        .all()
    )
    sessions = (
        db.query(WorkoutSession)
        .options(joinedload(WorkoutSession.sets))
        .filter(WorkoutSession.user_id == user_id)
        .all()
    )
    pose_summaries = (
        db.query(PoseSessionSummary)
        .filter(PoseSessionSummary.user_id == user_id)
        .order_by(PoseSessionSummary.created_at.desc())
        .all()
    )
    measurements = (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == user_id)
        .order_by(BodyMeasurement.recorded_at.asc())
        .all()
    )
    prs = db.query(PersonalRecord).filter(PersonalRecord.user_id == user_id).all()
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": {
            "id": str(profile.id),
            "email": profile.email,
            "full_name": profile.full_name,
            "age": profile.age,
            "height_cm": profile.height_cm,
            "weight_kg": profile.weight_kg,
            "fitness_goal": profile.fitness_goal,
            "experience_level": profile.experience_level,
            "available_equipment": prefs.available_equipment if prefs else [],
            "preferred_days": prefs.preferred_days if prefs else [],
            "session_duration_minutes": prefs.session_duration_minutes if prefs else 45,
        },
        "workout_plans": [_serialize_plan(p) for p in plans],
        "workout_sessions": [
            {
                "id": str(s.id),
                "title": s.title,
                "status": s.status,
                "started_at": s.started_at.isoformat(),
                "completed_at": s.completed_at.isoformat() if s.completed_at else None,
                "duration_seconds": s.duration_seconds,
                "total_volume_kg": s.total_volume_kg,
                "sets": [
                    {
                        "exercise_slug": st.exercise_slug,
                        "set_number": st.set_number,
                        "reps": st.reps,
                        "weight_kg": st.weight_kg,
                    }
                    for st in s.sets
                ],
            }
            for s in sessions
        ],
        "pose_summaries": [
            {
                "id": str(ps.id),
                "exercise_slug": ps.exercise_slug,
                "total_reps": ps.total_reps,
                "valid_reps": ps.valid_reps,
                "average_confidence": ps.average_confidence,
                "created_at": ps.created_at.isoformat(),
            }
            for ps in pose_summaries
        ],
        "body_measurements": [
            {"weight_kg": m.weight_kg, "recorded_at": m.recorded_at.isoformat(), "notes": m.notes}
            for m in measurements
        ],
        "personal_records": [
            {
                "exercise_slug": p.exercise_slug,
                "best_weight_kg": p.best_weight_kg,
                "best_reps": p.best_reps,
                "estimated_1rm_kg": p.estimated_1rm_kg,
            }
            for p in prs
        ],
    }


@router.delete("/profile")
def delete_user_data(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.id == user_id).first()
    if profile:
        db.delete(profile)
        db.commit()
    return {"deleted": True}


@router.get("/exercises")
def list_exercises(
    search: Optional[str] = Query(default=None),
    muscle: Optional[str] = Query(default=None),
    equipment: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    if db.query(Exercise).count() == 0:
        seed_database(db)

    exercises = (
        db.query(Exercise)
        .options(joinedload(Exercise.muscles).joinedload(ExerciseMuscle.muscle_group))
        .all()
    )
    serialized = [_serialize_exercise(ex) for ex in exercises]
    if search:
        q = search.lower()
        serialized = [e for e in serialized if q in e["name"].lower() or q in e["description"].lower()]
    if muscle:
        serialized = [
            e
            for e in serialized
            if muscle in e["primary_muscles"] or muscle in e["secondary_muscles"]
        ]
    if equipment:
        serialized = [e for e in serialized if equipment in e["equipment"]]
    if difficulty:
        serialized = [e for e in serialized if e["difficulty"] == difficulty]

    return {"total": len(serialized), "items": serialized[offset : offset + limit]}


def _find_exercise(db: Session, identifier: str) -> Exercise:
    if db.query(Exercise).count() == 0:
        seed_database(db)
    query = db.query(Exercise).options(
        joinedload(Exercise.muscles).joinedload(ExerciseMuscle.muscle_group),
        joinedload(Exercise.animation),
    )
    ex = query.filter(Exercise.slug == identifier).first()
    if not ex:
        try:
            uid = uuid.UUID(identifier)
            ex = query.filter(Exercise.id == uid).first()
        except ValueError:
            ex = None
    if not ex:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found.")
    return ex


@router.get("/exercises/{identifier}")
def get_exercise_detail(identifier: str, db: Session = Depends(get_db)):
    ex = _find_exercise(db, identifier)
    return _serialize_exercise(ex)


@router.get("/exercises/{identifier}/simulation")
def get_exercise_simulation(identifier: str, db: Session = Depends(get_db)):
    ex = _find_exercise(db, identifier)
    anim = ex.animation
    if not anim:
        raise HTTPException(status_code=404, detail="Simulation manifest not found.")
    return {
        "exercise_slug": ex.slug,
        "asset_status": anim.asset_status,
        "glb_model_path": anim.glb_model_path,
        "glb_clip_name": anim.glb_clip_name,
        "equipment_model": anim.equipment_model,
        "duration_seconds": anim.duration_seconds,
        "default_camera_preset": anim.default_camera_preset,
        "target_muscle_mesh_ids": anim.target_muscle_mesh_ids,
        "phases": anim.phases,
        "joint_definitions": anim.joint_definitions,
        "anatomical_validation_note": anim.anatomical_validation_note,
    }


@router.get("/muscles")
def list_muscles(db: Session = Depends(get_db)):
    if db.query(MuscleGroup).count() == 0:
        seed_database(db)
    groups = db.query(MuscleGroup).all()
    return [
        {
            "id": str(g.id),
            "slug": g.slug,
            "name": g.name,
            "region": g.region,
            "description": g.description,
            "function_summary": g.function_summary,
            "training_tip": g.training_tip,
        }
        for g in groups
    ]


@router.post("/workout-plans/generate", status_code=status.HTTP_201_CREATED)
def generate_workout_plan(
    payload: PlanGenerateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    profile = _ensure_profile(db, user_id)
    prefs = profile.preferences
    if db.query(Exercise).count() == 0:
        seed_database(db)

    ex_rows = (
        db.query(Exercise)
        .options(joinedload(Exercise.muscles).joinedload(ExerciseMuscle.muscle_group))
        .all()
    )
    catalog = [_serialize_exercise(ex) for ex in ex_rows]

    last_session = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.user_id == user_id, WorkoutSession.status == "completed")
        .order_by(WorkoutSession.completed_at.desc())
        .first()
    )

    plan_dict = build_deterministic_plan(
        exercises_catalog=catalog,
        goal=profile.fitness_goal,
        experience_level=profile.experience_level,
        available_equipment=prefs.available_equipment if prefs else ["bodyweight"],
        preferred_days=prefs.preferred_days if prefs else ["Mon", "Wed", "Fri"],
        session_duration_minutes=prefs.session_duration_minutes if prefs else 45,
        exercise_preferences=prefs.exercise_preferences if prefs else [],
        physical_limitations=prefs.physical_limitations if prefs else "",
        split_type=payload.split_type,
        custom_name=payload.custom_name,
        custom_exercise_slugs=payload.custom_exercise_slugs,
        last_difficulty=last_session.perceived_difficulty if last_session else None,
    )

    # Mark older plans inactive
    db.query(WorkoutPlan).filter(WorkoutPlan.user_id == user_id).update({"is_active": False})

    plan = WorkoutPlan(
        user_id=user_id,
        name=plan_dict["name"],
        split_type=plan_dict["split_type"],
        goal=plan_dict["goal"],
        experience_level=plan_dict["experience_level"],
        days_per_week=plan_dict["days_per_week"],
        rationale=plan_dict["rationale"],
        progression_rule=plan_dict["progression_rule"],
        is_active=True,
    )
    db.add(plan)
    db.flush()

    for d_data in plan_dict["days"]:
        day = WorkoutDay(
            plan_id=plan.id,
            day_index=d_data["day_index"],
            day_name=d_data["day_name"],
            title=d_data["title"],
            is_rest_day=d_data["is_rest_day"],
            warmup_guidance=d_data["warmup_guidance"],
            estimated_minutes=d_data["estimated_minutes"],
        )
        db.add(day)
        db.flush()
        for ex_item in d_data["exercises"]:
            db.add(WorkoutPlanExercise(workout_day_id=day.id, **ex_item))

    db.commit()
    db.refresh(plan)
    loaded = (
        db.query(WorkoutPlan)
        .options(joinedload(WorkoutPlan.days).joinedload(WorkoutDay.exercises))
        .filter(WorkoutPlan.id == plan.id)
        .first()
    )
    return _serialize_plan(loaded)


@router.get("/workout-plans")
def list_workout_plans(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    plans = (
        db.query(WorkoutPlan)
        .options(joinedload(WorkoutPlan.days).joinedload(WorkoutDay.exercises))
        .filter(WorkoutPlan.user_id == user_id)
        .order_by(WorkoutPlan.created_at.desc())
        .all()
    )
    return [_serialize_plan(p) for p in plans]


@router.get("/workout-plans/{plan_id}")
def get_workout_plan(
    plan_id: uuid.UUID,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    plan = (
        db.query(WorkoutPlan)
        .options(joinedload(WorkoutPlan.days).joinedload(WorkoutDay.exercises))
        .filter(WorkoutPlan.id == plan_id, WorkoutPlan.user_id == user_id)
        .first()
    )
    if not plan:
        raise HTTPException(status_code=404, detail="Workout plan not found.")
    return _serialize_plan(plan)


@router.put("/workout-plans/{plan_id}")
def update_workout_plan(
    plan_id: uuid.UUID,
    payload: PlanUpdateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    plan = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.id == plan_id, WorkoutPlan.user_id == user_id)
        .first()
    )
    if not plan:
        raise HTTPException(status_code=404, detail="Workout plan not found.")
    if payload.name is not None:
        plan.name = payload.name
    if payload.is_active is not None:
        if payload.is_active:
            db.query(WorkoutPlan).filter(WorkoutPlan.user_id == user_id).update({"is_active": False})
        plan.is_active = payload.is_active
    db.commit()
    return get_workout_plan(plan_id=plan_id, user_id=user_id, db=db)


@router.delete("/workout-plans/{plan_id}")
def delete_workout_plan(
    plan_id: uuid.UUID,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    plan = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.id == plan_id, WorkoutPlan.user_id == user_id)
        .first()
    )
    if not plan:
        raise HTTPException(status_code=404, detail="Workout plan not found.")
    db.delete(plan)
    db.commit()
    return {"deleted": True}


@router.post("/workout-sessions", status_code=status.HTTP_201_CREATED)
def create_workout_session(
    payload: SessionCreateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    _ensure_profile(db, user_id)
    session = WorkoutSession(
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
        "started_at": session.started_at.isoformat(),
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
        .order_by(WorkoutSession.started_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": str(s.id),
            "title": s.title,
            "status": s.status,
            "started_at": s.started_at.isoformat(),
            "completed_at": s.completed_at.isoformat() if s.completed_at else None,
            "duration_seconds": s.duration_seconds,
            "perceived_difficulty": s.perceived_difficulty,
            "total_volume_kg": s.total_volume_kg,
            "sets": [
                {
                    "id": str(st.id),
                    "exercise_slug": st.exercise_slug,
                    "set_number": st.set_number,
                    "reps": st.reps,
                    "weight_kg": st.weight_kg,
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
    session = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found.")

    w_set = WorkoutSet(
        session_id=session.id,
        user_id=user_id,
        exercise_slug=payload.exercise_slug,
        set_number=payload.set_number,
        reps=payload.reps,
        weight_kg=payload.weight_kg,
        rpe=payload.rpe,
        tracking_source=payload.tracking_source,
    )
    db.add(w_set)
    session.total_volume_kg += round(payload.reps * payload.weight_kg, 2)

    # Update Personal Record if weighted set achieves higher Epley e1RM
    if payload.weight_kg > 0 and payload.reps > 0:
        e1rm = round(payload.weight_kg * (1 + min(payload.reps, 15) / 30), 1)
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
                    estimated_1rm_kg=e1rm,
                )
            )
        elif e1rm > existing_pr.estimated_1rm_kg:
            existing_pr.best_weight_kg = payload.weight_kg
            existing_pr.best_reps = payload.reps
            existing_pr.estimated_1rm_kg = e1rm
            existing_pr.achieved_at = datetime.now(timezone.utc)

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
    session = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found.")

    session.status = "completed"
    session.completed_at = datetime.now(timezone.utc)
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


@router.post("/pose-summaries", status_code=status.HTTP_201_CREATED)
def create_pose_summary(
    payload: PoseSummaryCreateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    _ensure_profile(db, user_id)
    summary = PoseSessionSummary(
        user_id=user_id,
        exercise_slug=payload.exercise_slug,
        total_reps=payload.total_reps,
        valid_reps=payload.valid_reps,
        average_confidence=payload.average_confidence,
        form_feedback_items=payload.form_feedback_items,
        duration_seconds=payload.duration_seconds,
    )
    db.add(summary)
    db.commit()
    db.refresh(summary)
    return {"id": str(summary.id), "created_at": summary.created_at.isoformat()}


@router.get("/pose-summaries")
def list_pose_summaries(
    limit: int = Query(default=25, ge=1, le=100),
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(PoseSessionSummary)
        .filter(PoseSessionSummary.user_id == user_id)
        .order_by(PoseSessionSummary.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": str(r.id),
            "exercise_slug": r.exercise_slug,
            "total_reps": r.total_reps,
            "valid_reps": r.valid_reps,
            "average_confidence": r.average_confidence,
            "form_feedback_items": r.form_feedback_items,
            "duration_seconds": r.duration_seconds,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/analytics/overview")
def analytics_overview(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    completed = (
        db.query(WorkoutSession)
        .options(joinedload(WorkoutSession.sets))
        .filter(WorkoutSession.user_id == user_id, WorkoutSession.status == "completed")
        .all()
    )
    total_volume = sum(s.total_volume_kg for s in completed)
    total_sets = sum(len(s.sets) for s in completed)
    total_reps = sum(sum(st.reps for st in s.sets) for s in completed)
    total_duration = sum(s.duration_seconds for s in completed)
    return {
        "completed_workouts": len(completed),
        "total_sets": total_sets,
        "total_reps": total_reps,
        "total_volume_kg": round(total_volume, 2),
        "total_duration_seconds": total_duration,
    }


@router.get("/analytics/progress")
def analytics_progress(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    measurements = (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == user_id)
        .order_by(BodyMeasurement.recorded_at.asc())
        .all()
    )
    return [
        {
            "id": str(m.id),
            "weight_kg": m.weight_kg,
            "notes": m.notes,
            "recorded_at": m.recorded_at.isoformat(),
        }
        for m in measurements
    ]


@router.post("/analytics/progress", status_code=status.HTTP_201_CREATED)
def add_body_measurement(
    payload: BodyMeasurementCreateRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    profile = _ensure_profile(db, user_id)
    measurement = BodyMeasurement(user_id=user_id, weight_kg=payload.weight_kg, notes=payload.notes)
    profile.weight_kg = payload.weight_kg
    db.add(measurement)
    db.commit()
    db.refresh(measurement)
    return {"id": str(measurement.id), "weight_kg": measurement.weight_kg}


@router.get("/personal-records")
def list_personal_records(
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
):
    records = (
        db.query(PersonalRecord)
        .filter(PersonalRecord.user_id == user_id)
        .order_by(PersonalRecord.achieved_at.desc())
        .all()
    )
    return [
        {
            "id": str(r.id),
            "exercise_slug": r.exercise_slug,
            "best_weight_kg": r.best_weight_kg,
            "best_reps": r.best_reps,
            "estimated_1rm_kg": r.estimated_1rm_kg,
            "achieved_at": r.achieved_at.isoformat(),
        }
        for r in records
    ]


@router.post("/coach/chat", response_model=CoachChatResponse)
async def coach_chat(
    payload: CoachChatRequest,
    user_id: uuid.UUID = Depends(verify_supabase_jwt),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    check_rate_limit(f"coach:{user_id}", max(5, settings.rate_limit_per_minute // 4))
    profile = _ensure_profile(db, user_id)
    convo = None
    if payload.conversation_id:
        convo = (
            db.query(AiConversation)
            .filter(AiConversation.id == payload.conversation_id, AiConversation.user_id == user_id)
            .first()
        )
    if not convo:
        convo = AiConversation(user_id=user_id, title="FitSim AI Coach")
        db.add(convo)
        db.flush()

    clean_message = payload.message.strip()
    db.add(AiMessage(conversation_id=convo.id, role="user", content=clean_message, source="user"))

    if db.query(Exercise).count() == 0:
        seed_database(db)

    recent_sessions = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.user_id == user_id, WorkoutSession.status == "completed")
        .order_by(WorkoutSession.completed_at.desc())
        .limit(5)
        .all()
    )
    active_plan = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.user_id == user_id, WorkoutPlan.is_active.is_(True))
        .first()
    )
    msg_lower = clean_message.lower()
    all_exercises = db.query(Exercise).all()
    matched_exercises = [
        {
            "slug": ex.slug,
            "name": ex.name,
            "difficulty": ex.difficulty,
            "instructions": ex.instructions[:3],
            "breathing_guidance": ex.breathing_guidance,
            "alternatives": ex.alternatives,
        }
        for ex in all_exercises
        if ex.name.lower() in msg_lower or ex.slug.replace("-", " ") in msg_lower
    ][:3]

    merged_context = {
        "goal": profile.fitness_goal,
        "experience_level": profile.experience_level,
        "availableEquipment": profile.preferences.available_equipment if profile.preferences else [],
        "activePlanName": active_plan.name if active_plan else None,
        "recentSessionsCount": len(recent_sessions),
        "recentTotalVolumeKg": round(sum(s.total_volume_kg for s in recent_sessions), 1),
        "matchedExercises": matched_exercises,
        **(payload.context or {}),
    }
    reply, source, safety_flagged = await generate_coach_reply(
        clean_message, merged_context, settings
    )

    assistant_msg = AiMessage(
        conversation_id=convo.id,
        role="assistant",
        content=reply,
        source=source,
        safety_flagged=safety_flagged,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return CoachChatResponse(
        conversation_id=convo.id,
        reply=reply,
        source=source,  # type: ignore[arg-type]
        safety_flagged=safety_flagged,
        created_at=assistant_msg.created_at,
    )
