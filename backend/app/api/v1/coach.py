"""Account-scoped coach. Responses are text; no model output can execute a workout write."""
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.api.v1.dependencies import _ensure_profile, _serialize_sqlite_write, _utc
from app.core.config import Settings, get_settings
from app.core.security import check_rate_limit, verify_supabase_jwt
from app.db.models import AiConversation, AiMessage, Exercise, Profile, WorkoutPlan, WorkoutSession
from app.db.session import get_db
from app.schemas.fitness import CoachChatRequest, CoachChatResponse, CoachCheckIn
from app.services.coach import generate_coach_reply
from app.services.recommendation import _equipment_matches, _is_safe_for_limitations

router = APIRouter(prefix="/coach")


def _owned_thread(db, user_id, conversation_id, *, lock=False):
    query = db.query(AiConversation).filter_by(id=conversation_id, user_id=user_id)
    thread = (query.with_for_update() if lock else query).first()
    if thread is None:
        raise HTTPException(404, "Conversation not found.")
    return thread


def _session_summary(session):
    # Keep the prompt bounded even for unusually large sessions. No notes, IDs or contact data.
    exercises = {}
    for logged in sorted(session.sets, key=lambda item: item.set_number):
        sets = exercises.setdefault(logged.exercise_slug, [])
        sets.append({"reps": logged.reps, "kg": logged.weight_kg, "seconds": logged.duration_seconds,
                     "effort": logged.rpe})
    return {
        "completed": _utc(session.completed_at or session.started_at),
        "effort": session.perceived_difficulty,
        "exercises": [{"slug": slug, "setCount": len(sets), "lastSets": sets[-5:]}
                      for slug, sets in list(exercises.items())[:10]],
    }


def _context(db, user_id, message, check_in, conversation_id):
    profile = _ensure_profile(db, user_id)
    recent = (db.query(WorkoutSession).options(joinedload(WorkoutSession.sets))
              .filter_by(user_id=user_id, status="completed")
              .order_by(WorkoutSession.completed_at.desc()).limit(5).all())
    plan = db.query(WorkoutPlan).filter_by(user_id=user_id, is_active=True).first()
    day = next((d for d in plan.days if d.day_name == check_in.weekday), None) if plan else None
    catalog = db.query(Exercise).all()
    prefs = profile.preferences
    available = prefs.available_equipment or ["bodyweight"]
    eligible = {
        ex.slug: ex.name for ex in catalog
        if _equipment_matches(ex.equipment, available, False)
        and _is_safe_for_limitations(ex.slug, prefs.physical_limitations or "")
        and not (profile.experience_level == "beginner" and ex.difficulty == "advanced")
    }
    lower = message.lower().replace("-", " ")
    mentioned = [ex for ex in catalog if ex.name.lower().replace("-", " ") in lower
                 or ex.slug.replace("-", " ") in lower]
    if not mentioned:
        mentioned = [ex for ex in catalog if ex.slug == check_in.currentExercise]
    matched = [
        {"slug": ex.slug, "name": ex.name, "difficulty": ex.difficulty,
         "instructions": ex.instructions, "breathing_guidance": ex.breathing_guidance,
         "alternatives": [eligible[slug] for slug in ex.alternatives if slug in eligible],
         "eligible": ex.slug in eligible}
        for ex in mentioned[:3]
    ]
    history = []
    if conversation_id:
        _owned_thread(db, user_id, conversation_id)
        history = (db.query(AiMessage).filter_by(conversation_id=conversation_id)
                   .order_by(AiMessage.created_at.desc()).limit(10).all())
    return {
        "goal": profile.fitness_goal, "experience_level": profile.experience_level,
        "availableEquipment": available, "limitationsOnFile": bool(prefs.physical_limitations),
        "activePlanName": plan.name if plan else None,
        "checkIn": {"readiness": check_in.readiness, "programWeek": check_in.programWeek,
                    "weekday": check_in.weekday},
        "scheduledBaseline": None if not day else {
            "title": day.title, "rest": day.is_rest_day,
            "exercises": [{"slug": item.exercise_slug, "sets": item.sets, "target": item.rep_range,
                           "restSeconds": item.rest_seconds}
                          for item in sorted(day.exercises, key=lambda item: item.order_index)[:12]],
        },
        "recentSessionsCount": len(recent),
        "recentTotalVolumeKg": round(sum(s.total_volume_kg for s in recent), 1),
        "recentSessions": [_session_summary(s) for s in recent],
        "matchedExercises": matched, "eligibleExerciseNames": list(eligible.values()),
        "conversationHistory": [{"role": m.role, "content": m.content[:2000]} for m in reversed(history)],
    }


@router.post("/chat", response_model=CoachChatResponse)
async def coach_chat(payload: CoachChatRequest, user_id: uuid.UUID = Depends(verify_supabase_jwt),
                     db: Session = Depends(get_db), settings: Settings = Depends(get_settings)):
    check_rate_limit(f"coach:{user_id}", max(5, settings.rate_limit_per_minute // 4))
    message = payload.message.strip()
    if not message:
        raise HTTPException(422, "Enter a question.")
    context = _context(db, user_id, message, payload.context or CoachCheckIn(), payload.conversation_id)
    # Never hold a SQLite write lock or a pooled connection during an external request.
    db.rollback()
    reply, source, flagged = await generate_coach_reply(message, context, settings)
    _serialize_sqlite_write(db)
    if payload.conversation_id:
        thread = _owned_thread(db, user_id, payload.conversation_id, lock=True)
    else:
        if not db.query(Profile.id).filter_by(id=user_id).with_for_update().first():
            raise HTTPException(404, "Account not found.")
        thread = AiConversation(user_id=user_id, title="FitSim AI Coach")
        db.add(thread)
        db.flush()
    answer = AiMessage(conversation_id=thread.id, role="assistant", content=reply,
                       source=source, safety_flagged=flagged)
    db.add_all([AiMessage(conversation_id=thread.id, role="user", content=message, source="user"), answer])
    db.flush()
    response = CoachChatResponse(conversation_id=thread.id, reply=reply, source=source,
                                 safety_flagged=flagged, created_at=_utc(answer.created_at))
    db.commit()
    return response


@router.delete("/conversations/{conversation_id}")
def delete_conversation(conversation_id: uuid.UUID, user_id: uuid.UUID = Depends(verify_supabase_jwt),
                        db: Session = Depends(get_db)):
    _serialize_sqlite_write(db)
    thread = db.query(AiConversation).filter_by(id=conversation_id, user_id=user_id).with_for_update().first()
    if thread:
        db.delete(thread)
        db.commit()
    # Idempotent and does not reveal whether another account owns this ID.
    return {"deleted": True}
