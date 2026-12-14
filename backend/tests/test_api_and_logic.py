import os
import uuid
import jwt
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_fitsim.db"
os.environ["SUPABASE_JWT_SECRET"] = "test-super-secret-signing-key-for-ci"
os.environ["ALLOW_DEV_FALLBACK_AUTH"] = "false"

from app.core.config import get_settings  # noqa: E402
from app.db.session import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


def make_bearer(user_id: uuid.UUID) -> dict:
    token = jwt.encode(
        {"sub": str(user_id), "role": "authenticated"},
        "test-super-secret-signing-key-for-ci",
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def reset_db():
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def test_health_and_exercise_seed():
    with TestClient(app) as client:
        res = client.get("/api/v1/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        ex_res = client.get("/api/v1/exercises")
        assert ex_res.status_code == 200
        data = ex_res.json()
        assert data["total"] >= 19

        sim_res = client.get("/api/v1/exercises/barbell-squat/simulation")
        assert sim_res.status_code == 200
        assert sim_res.json()["exercise_slug"] == "barbell-squat"

        muscles_res = client.get("/api/v1/muscles")
        assert muscles_res.status_code == 200
        assert len(muscles_res.json()) == 11


def test_authorization_and_user_isolation():
    user_a = uuid.uuid4()
    user_b = uuid.uuid4()

    with TestClient(app) as client:
        # Unauthenticated request rejected
        assert client.get("/api/v1/profile").status_code == 401

        # User A creates a workout plan
        res_a = client.post(
            "/api/v1/workout-plans/generate",
            json={"split_type": "upper_lower"},
            headers=make_bearer(user_a),
        )
        assert res_a.status_code == 201
        plan_id = res_a.json()["id"]

        # User B cannot read or delete User A's plan
        assert (
            client.get(f"/api/v1/workout-plans/{plan_id}", headers=make_bearer(user_b)).status_code
            == 404
        )
        assert (
            client.delete(f"/api/v1/workout-plans/{plan_id}", headers=make_bearer(user_b)).status_code
            == 404
        )


def test_request_validation_and_session_pr_flow():
    user_id = uuid.uuid4()
    headers = make_bearer(user_id)

    with TestClient(app) as client:
        # Validation rejects out-of-range age
        bad_profile = client.put("/api/v1/profile", json={"age": 5}, headers=headers)
        assert bad_profile.status_code == 422

        # Update valid profile
        ok_profile = client.put(
            "/api/v1/profile",
            json={
                "full_name": "Pytest Athlete",
                "age": 29,
                "fitness_goal": "strength",
                "experience_level": "intermediate",
                "available_equipment": ["barbell", "dumbbell", "bodyweight"],
                "preferred_days": ["Mon", "Wed", "Fri"],
                "onboarding_completed": True,
            },
            headers=headers,
        )
        assert ok_profile.status_code == 200
        assert ok_profile.json()["fitness_goal"] == "strength"

        # Start session, log set, complete session
        sess = client.post(
            "/api/v1/workout-sessions",
            json={"title": "Strength A"},
            headers=headers,
        )
        assert sess.status_code == 201
        sid = sess.json()["id"]

        set_res = client.post(
            f"/api/v1/workout-sessions/{sid}/sets",
            json={"exercise_slug": "barbell-squat", "set_number": 1, "reps": 5, "weight_kg": 100.0},
            headers=headers,
        )
        assert set_res.status_code == 201
        assert set_res.json()["total_volume_kg"] == 500.0

        comp_res = client.post(
            f"/api/v1/workout-sessions/{sid}/complete",
            json={"duration_seconds": 2400, "perceived_difficulty": "moderate"},
            headers=headers,
        )
        assert comp_res.status_code == 200

        overview = client.get("/api/v1/analytics/overview", headers=headers).json()
        assert overview["completed_workouts"] == 1
        assert overview["total_volume_kg"] == 500.0

        prs = client.get("/api/v1/personal-records", headers=headers).json()
        assert len(prs) == 1
        assert prs[0]["best_weight_kg"] == 100.0

        pose_res = client.post(
            "/api/v1/pose-summaries",
            json={
                "exercise_slug": "barbell-squat",
                "total_reps": 10,
                "valid_reps": 9,
                "average_confidence": 0.92,
                "form_feedback_items": ["Solid squat depth."],
                "duration_seconds": 95,
            },
            headers=headers,
        )
        assert pose_res.status_code == 201
        pose_list = client.get("/api/v1/pose-summaries", headers=headers).json()
        assert len(pose_list) == 1

        exported = client.get("/api/v1/profile/export", headers=headers).json()
        assert len(exported["workout_sessions"]) == 1
        assert len(exported["pose_summaries"]) == 1


def test_recommendation_rules_safety_and_progression():
    from app.services.recommendation import build_deterministic_plan

    with TestClient(app) as client:
        catalog = client.get("/api/v1/exercises").json()["items"]

    plan = build_deterministic_plan(
        exercises_catalog=catalog,
        goal="strength",
        experience_level="beginner",
        available_equipment=["bodyweight"],
        preferred_days=["Mon", "Wed", "Fri"],
        session_duration_minutes=40,
        exercise_preferences=["chest"],
        physical_limitations="knee discomfort",
        last_difficulty="very_hard",
    )
    assert plan["split_type"] == "bodyweight"
    assert plan["days_per_week"] == 3
    training_days = [d for d in plan["days"] if not d["is_rest_day"]]
    assert len(training_days) == 3
    for day in training_days:
        for ex in day["exercises"]:
            assert ex["exercise_slug"] not in ("barbell-squat", "lunges")
            assert "reduce load" in ex["progression_note"].lower()


def test_coach_safety_guardrails_and_fallback():
    user_id = uuid.uuid4()
    headers = make_bearer(user_id)

    with TestClient(app) as client:
        pain_res = client.post(
            "/api/v1/coach/chat",
            json={"message": "I have sharp knee pain when squatting"},
            headers=headers,
        )
        assert pain_res.status_code == 200
        body = pain_res.json()
        assert body["safety_flagged"] is True
        assert "stop" in body["reply"].lower()
