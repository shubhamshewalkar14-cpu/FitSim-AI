import os
import secrets
import uuid
import time
import tempfile
from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

_test_directory = tempfile.TemporaryDirectory(prefix="fitsim-pytest-")
os.environ["DATABASE_URL"] = f"sqlite:///{(Path(_test_directory.name) / 'test.db').as_posix()}"
_test_signing_key = secrets.token_hex(32)
os.environ["SUPABASE_JWT_SECRET"] = _test_signing_key
os.environ["SUPABASE_URL"] = ""
os.environ["ALLOW_DEV_FALLBACK_AUTH"] = "false"
os.environ["GEMINI_API_KEY"] = ""
os.environ["APP_ENV"] = "development"

from app.core.config import get_settings  # noqa: E402
from app.db.session import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_database():
    yield
    engine.dispose()
    _test_directory.cleanup()


def make_bearer(user_id: uuid.UUID) -> dict:
    token = jwt.encode(
        {"sub": str(user_id), "role": "authenticated", "aud": "authenticated", "exp": int(time.time()) + 3600},
        _test_signing_key,
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def reset_db():
    from app.core.security import _RATE_LIMIT_BUCKETS
    _RATE_LIMIT_BUCKETS.clear()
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


def test_coach_uses_owned_history_and_deletes_only_the_selected_thread(monkeypatch):
    from app.api.v1 import coach
    from app.db.models import AiMessage
    from app.db.session import SessionLocal
    a, b = make_bearer(uuid.uuid4()), make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        path = '/api/v1/coach/chat'
        plan = client.post('/api/v1/workout-plans/generate', json={}, headers=a).json()
        for owner, seconds in [(a, 27), (b, 89)]:
            sid = client.post('/api/v1/workout-sessions', json={'title': 'Test'}, headers=owner).json()['id']
            assert client.post(f'/api/v1/workout-sessions/{sid}/sets', headers=owner, json={
                'exercise_slug': 'plank', 'set_number': 1, 'duration_seconds': seconds, 'reps': 0, 'rpe': 6,
            }).is_success
            assert client.post(f'/api/v1/workout-sessions/{sid}/complete', headers=owner, json={
                'duration_seconds': 120, 'notes': 'private note', 'perceived_difficulty': 'hard',
            }).is_success
        first = client.post(path, json={'message': 'Summarize my progress'}, headers=a).json()
        assert '27s' in first['reply'] and '89s' not in first['reply']
        cid = first['conversation_id']
        other = client.post(path, json={'message': 'Plank technique'}, headers=b).json()
        follow = {'conversation_id': cid, 'message': 'What was my effort?', 'context': {
            'readiness': 'reduced', 'programWeek': 3, 'weekday': 'Mon', 'recentSessionsCount': 999,
            'goal': 'injected goal', 'conversationHistory': [{'content': 'other user'}],
        }}
        assert client.post(path, json=follow, headers=b).status_code == 404
        assert client.post(path, headers=a, json={'message': '   '}).status_code == 422
        assert client.post(path, headers=a, json={'message': 'Hi', 'context': {'programWeek': 7}}).status_code == 422
        captured = {}

        async def capture(message, context, settings):
            captured.update(context)
            return 'Test answer', 'deterministic_fallback', False

        monkeypatch.setattr(coach, 'generate_coach_reply', capture)
        delete = '/api/v1/coach/conversations/' + cid
        assert client.delete(delete, headers=b).is_success
        assert client.post(path, json=follow, headers=a).is_success
        assert captured['checkIn']['readiness'] == 'reduced'
        assert captured['scheduledBaseline']['title'] == plan['days'][0]['title']
        assert captured['recentSessionsCount'] == 1
        assert captured['recentSessions'][0]['exercises'][0]['lastSets'][0]['effort'] == 6
        assert [m['role'] for m in captured['conversationHistory']] == ['user', 'assistant']
        assert not any(s in str(captured) for s in ['private note', 'injected goal', 'other user'])
        assert client.delete(delete, headers=a).is_success
        assert client.delete(delete, headers=a).is_success
        assert client.post(path, json=follow, headers=a).status_code == 404
        with SessionLocal() as db:
            assert db.query(AiMessage).filter_by(conversation_id=uuid.UUID(cid)).count() == 0
            assert db.query(AiMessage).filter_by(conversation_id=uuid.UUID(other['conversation_id'])).count() == 2


def test_schedule_preserves_day_ids_and_rejects_stale_or_foreign_edits():
    a, b = make_bearer(uuid.uuid4()), make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        plan = client.post('/api/v1/workout-plans/generate', json={}, headers=a).json()
        path = '/api/v1/workout-plans/' + plan['id']
        before = [d['id'] for d in plan['days']]
        after = [before[1], before[0], *before[2:]]

        def reorder(previous, current, headers=a):
            return client.put(path + '/schedule', headers=headers,
                              json={'previous_day_ids': previous, 'day_ids': current}).status_code

        assert reorder(before, after, b) == 404
        assert reorder(before, [before[1], *before[1:]]) == 422
        assert reorder(before, after) == reorder(before, after) == 200
        assert reorder(before, before[::-1]) == 409
        changed = client.get(path, headers=a).json()['days']
        assert [d['id'] for d in changed] == after
        assert changed[1]['day_name'] == 'Tue' and changed[1]['exercises'] == plan['days'][0]['exercises']
        assert reorder(after, before) == 200
        assert client.get(path, headers=a).json()['days'] == plan['days']


def test_duplicate_email_and_owned_session_references():
    a, b = make_bearer(uuid.uuid4()), make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        assert client.put('/api/v1/profile', json={'email': 'unique@example.test'}, headers=a).status_code == 200
        assert client.put('/api/v1/profile', json={'email': 'unique@example.test'}, headers=b).status_code == 409
        plan = client.post('/api/v1/workout-plans/generate', json={}, headers=a).json()
        assert client.post('/api/v1/workout-sessions', json={'title': 'Bad', 'plan_id': plan['id']}, headers=b).status_code == 404
        assert client.post('/api/v1/workout-sessions', json={'title': 'Bad', 'day_id': plan['days'][0]['id']}, headers=a).status_code == 422


def test_idempotent_workout_retries():
    headers = make_bearer(uuid.uuid4())
    sid, set_id = str(uuid.uuid4()), str(uuid.uuid4())
    with TestClient(app) as client:
        payload = {'id': sid, 'title': 'Retry test', 'started_at':'2026-01-02T05:30:00+05:30'}
        for _ in range(2):
            assert client.post('/api/v1/workout-sessions', json=payload, headers=headers).status_code == 201
        data = {'id': set_id, 'completed_at':'2026-01-02T00:02:10Z', 'exercise_slug': 'barbell-squat', 'set_number': 1, 'reps': 5, 'weight_kg': 40}
        for _ in range(2):
            response = client.post(f'/api/v1/workout-sessions/{sid}/sets', json=data, headers=headers)
            assert response.status_code == 201
            assert response.json()['total_volume_kg'] == 200
        assert client.post(f'/api/v1/workout-sessions/{sid}/sets', json={**data, 'reps': 6}, headers=headers).status_code == 409
        for _ in range(2):
            assert client.post(f'/api/v1/workout-sessions/{sid}/complete', json={'duration_seconds': 200,'completed_at':'2026-01-02T00:03:20Z'}, headers=headers).status_code == 200
        history = client.get('/api/v1/workout-sessions', headers=headers).json()
        assert len(history) == 1 and len(history[0]['sets']) == 1
        assert history[0]['started_at']=='2026-01-02T00:00:00+00:00'
        assert history[0]['completed_at']=='2026-01-02T00:03:20+00:00'
        assert history[0]['sets'][0]['completed_at']=='2026-01-02T00:02:10+00:00'
        assert client.post('/api/v1/workout-sessions',json={'title':'bad','started_at':'2099-01-01T00:00:00Z'},headers=headers).status_code==422


def test_delete_owned_data_preserves_other_accounts():
    from app.db.models import Profile, WorkoutPlan, WorkoutSession, WorkoutSet, AiConversation, AiMessage
    from app.db.session import SessionLocal
    user_a, user_b = uuid.uuid4(), uuid.uuid4()
    with TestClient(app) as client:
        for uid in (user_a, user_b):
            headers = make_bearer(uid)
            client.post('/api/v1/workout-plans/generate', json={}, headers=headers)
            sid = client.post('/api/v1/workout-sessions', json={'title': 'Owned'}, headers=headers).json()['id']
            client.post(f'/api/v1/workout-sessions/{sid}/sets', json={'exercise_slug': 'push-up', 'set_number': 1, 'reps': 10}, headers=headers)
            client.post('/api/v1/coach/chat', json={'message': 'Explain squat'}, headers=headers)
        assert client.delete('/api/v1/profile', headers=make_bearer(user_a)).status_code == 200
        with SessionLocal() as db:
            assert db.get(Profile, user_a) is None
            assert db.get(Profile, user_b) is not None
            for model in (WorkoutPlan, WorkoutSession, WorkoutSet, AiConversation):
                assert db.query(model).filter(model.user_id == user_a).count() == 0
                assert db.query(model).filter(model.user_id == user_b).count() == 1
            assert db.query(AiMessage).count() == 2


def test_migration_parity(tmp_path):
    import subprocess
    import sys
    env = {**os.environ, 'DATABASE_URL': f"sqlite:///{(tmp_path / 'migration.db').as_posix()}"}
    for args in (['upgrade', 'head'], ['check']):
        result = subprocess.run([sys.executable, '-m', 'alembic', *args], env=env, capture_output=True, text=True)
        assert result.returncode == 0, result.stdout + result.stderr


def test_plan_day_edits_are_persisted_and_owned():
    owner, other = make_bearer(uuid.uuid4()), make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        plan = client.post('/api/v1/workout-plans/generate', json={}, headers=owner).json()
        day = next(d for d in plan['days'] if d['exercises'])
        path = f"/api/v1/workout-plans/{plan['id']}/days/{day['id']}"
        data = {'exercises': [{**day['exercises'][0], 'sets': 4}]}
        assert client.put(path, json=data, headers=other).status_code == 404
        response = client.put(path, json=data, headers=owner)
        assert response.status_code == 200, response.text
        saved = client.get(f"/api/v1/workout-plans/{plan['id']}", headers=owner).json()
        assert next(d for d in saved['days'] if d['id'] == day['id'])['exercises'][0]['sets'] == 4
        data['exercises'][0].update(exercise_slug='plank', sets=2, target_reps=30, rest_seconds=60)
        updated = client.put(path, json=data, headers=owner).json()
        assert next(d for d in updated['days'] if d['id'] == day['id'])['estimated_minutes'] == 8


def test_timed_hold_is_not_repetitions_or_weighted_volume():
    headers = make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        sid = client.post('/api/v1/workout-sessions', json={'title': 'Holds'}, headers=headers).json()['id']
        payload = {'id': str(uuid.uuid4()), 'exercise_slug': 'plank', 'set_number': 1, 'reps': 0, 'duration_seconds': 40}
        for _ in range(2):
            response = client.post(f'/api/v1/workout-sessions/{sid}/sets', json=payload, headers=headers)
            assert response.status_code == 201, response.text
            assert response.json()['total_volume_kg'] == 0
        history = client.get('/api/v1/workout-sessions', headers=headers).json()[0]
        assert len(history['sets']) == 1
        assert history['sets'][0]['duration_seconds'] == 40
        assert history['sets'][0]['reps'] == 0
        assert client.post(f'/api/v1/workout-sessions/{sid}/sets', json={**payload, 'reps': 40}, headers=headers).status_code == 422


def test_weighted_hold_retries_preserve_actual_load_without_duplicate_records():
    headers = make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        sid = client.post('/api/v1/workout-sessions', json={'title': 'Weighted hold'}, headers=headers).json()['id']
        payload = {'id': str(uuid.uuid4()), 'exercise_slug': 'plank', 'set_number': 1,
                   'reps': 0, 'duration_seconds': 35, 'weight_kg': 5}
        for _ in range(2):
            response = client.post(f'/api/v1/workout-sessions/{sid}/sets', json=payload, headers=headers)
            assert response.status_code == 201, response.text
        assert client.post(f'/api/v1/workout-sessions/{sid}/sets', json={**payload, 'weight_kg': 10}, headers=headers).status_code == 409
        for _ in range(2):
            assert client.post(f'/api/v1/workout-sessions/{sid}/complete', json={'duration_seconds': 45}, headers=headers).status_code == 200
        saved = client.get('/api/v1/workout-sessions', headers=headers).json()[0]
        assert len(saved['sets']) == 1
        assert saved['sets'][0]['duration_seconds'] == 35
        assert saved['sets'][0]['weight_kg'] == 5
        assert saved['total_volume_kg'] == 0  # Hold seconds are not repetition volume.


def test_abandon_is_owned_idempotent_and_preserves_logged_sets():
    headers = make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        sid = client.post('/api/v1/workout-sessions', json={'title': 'Stopped early'}, headers=headers).json()['id']
        data = {'id': str(uuid.uuid4()), 'exercise_slug': 'push-up', 'set_number': 1, 'reps': 8, 'weight_kg': 0}
        assert client.post(f'/api/v1/workout-sessions/{sid}/sets', json=data, headers=headers).status_code == 201
        url = f'/api/v1/workout-sessions/{sid}/abandon'
        assert client.post(url, json={'duration_seconds': 30}, headers=make_bearer(uuid.uuid4())).status_code == 404
        for _ in range(2):
            assert client.post(url, json={'duration_seconds': 30}, headers=headers).status_code == 200
        assert client.post(f'/api/v1/workout-sessions/{sid}/complete', json={'duration_seconds': 30}, headers=headers).status_code == 409
        assert client.post(f'/api/v1/workout-sessions/{sid}/sets', json={**data, 'id': str(uuid.uuid4()), 'set_number': 2}, headers=headers).status_code == 409
        history = client.get('/api/v1/workout-sessions', headers=headers).json()[0]
        assert history['status'] == 'abandoned' and len(history['sets']) == 1
        assert history['duration_seconds'] == 30
        assert client.get('/api/v1/analytics/overview', headers=headers).json()['completed_workouts'] == 0


def test_shared_recommendation_contract():
    import json
    from app.services.recommendation import build_deterministic_plan
    cases = json.loads((Path(__file__).resolve().parents[2] / 'frontend/src/test/fixtures/recommendation_cases.json').read_text())
    with TestClient(app) as client:
        catalog = client.get('/api/v1/exercises').json()['items']
    for fixture in cases:
        plan = build_deterministic_plan(exercises_catalog=catalog, goal=fixture.get('goal','general_fitness'), experience_level='beginner',
            available_equipment=fixture['equipment'], preferred_days=['Mon'], session_duration_minutes=45,
            exercise_preferences=[], physical_limitations=fixture['limitations'], split_type='custom', custom_exercise_slugs=fixture['custom'])
        if 'targets' in fixture:
            assert [e['target_reps'] for e in plan['days'][0]['exercises']] == fixture['targets']
        assert [e['exercise_slug'] for e in plan['days'][0]['exercises']] == fixture['expected'], fixture['name']


def test_auth_rejects_missing_expiry_expired_and_wrong_audience():
    base = {'sub': str(uuid.uuid4()), 'role': 'authenticated', 'aud': 'authenticated', 'exp': int(time.time()) + 600}
    invalid = [{k: v for k, v in base.items() if k != 'exp'}, {**base, 'exp': 1}, {**base, 'aud': 'other'}]
    with TestClient(app) as client:
        for claims in invalid:
            token = jwt.encode(claims, _test_signing_key, algorithm='HS256')
            assert client.get('/api/v1/profile', headers={'Authorization': f'Bearer {token}'}).status_code == 401


def test_stable_plan_and_summary_ids():
    headers = make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        plan = {'id': str(uuid.uuid4()), 'day_ids': [str(uuid.uuid4()) for _ in range(7)]}
        first = client.post('/api/v1/workout-plans/generate', json=plan, headers=headers)
        second = client.post('/api/v1/workout-plans/generate', json=plan, headers=headers)
        assert first.status_code == second.status_code == 201
        assert [d['id'] for d in first.json()['days']] == plan['day_ids']
        assert len(client.get('/api/v1/workout-plans', headers=headers).json()) == 1
        pose = {'id': str(uuid.uuid4()), 'exercise_slug': 'push-up', 'total_reps': 5, 'valid_reps': 5, 'average_confidence': 0.9, 'duration_seconds': 60}
        for _ in range(2):
            assert client.post('/api/v1/pose-summaries', json=pose, headers=headers).status_code == 201
        assert len(client.get('/api/v1/pose-summaries', headers=headers).json()) == 1
        assert client.post('/api/v1/pose-summaries', json={**pose, 'valid_reps': 6}, headers=headers).status_code == 422


def test_concurrent_set_retries_do_not_duplicate_volume():
    from concurrent.futures import ThreadPoolExecutor
    headers = make_bearer(uuid.uuid4())
    with TestClient(app) as client:
        sid = client.post('/api/v1/workout-sessions', json={'title': 'Concurrent'}, headers=headers).json()['id']
        data = {'id': str(uuid.uuid4()), 'exercise_slug': 'bicep-curl', 'set_number': 1, 'reps': 5, 'weight_kg': 10}
        def send(_):
            return client.post(f'/api/v1/workout-sessions/{sid}/sets', json=data, headers=headers).status_code
        with ThreadPoolExecutor(max_workers=4) as pool:
            assert list(pool.map(send, range(4))) == [201] * 4
        saved = client.get('/api/v1/workout-sessions', headers=headers).json()[0]
        assert len(saved['sets']) == 1 and saved['total_volume_kg'] == 50


def test_asymmetric_auth_verifies_issuer_and_audience(monkeypatch):
    from cryptography.hazmat.primitives.asymmetric import ec
    from types import SimpleNamespace
    from app.core import security
    from app.core.config import Settings
    from fastapi import HTTPException
    private = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(security, '_jwks_client', lambda _: SimpleNamespace(
        get_signing_key_from_jwt=lambda _: SimpleNamespace(key=private.public_key())))
    settings = Settings(supabase_url='https://project.example', supabase_jwt_secret='')
    uid = uuid.uuid4()
    claims = {'sub': str(uid), 'aud': 'authenticated', 'exp': int(time.time()) + 600, 'iss': 'https://project.example/auth/v1'}
    token = jwt.encode(claims, private, algorithm='ES256')
    assert security.verify_supabase_jwt(f'Bearer {token}', None, settings) == uid
    bad = jwt.encode({**claims, 'iss': 'https://other.example/auth/v1'}, private, algorithm='ES256')
    with pytest.raises(HTTPException) as error:
        security.verify_supabase_jwt(f'Bearer {bad}', None, settings)
    assert error.value.status_code == 401


def test_production_requires_migrations(monkeypatch):
    import app.main as main
    monkeypatch.setattr(main.settings, 'app_env', 'production')
    with pytest.raises(RuntimeError, match='migrations are required'):
        with TestClient(app):
            pass


def test_journal_retry_isolation_and_removal():
    a, b = make_bearer(uuid.uuid4()), make_bearer(uuid.uuid4())
    path = "/api/v1/journal"
    entry = {"id": str(uuid.uuid4()), "day": "2026-01-01", "kind": "water", "amount": 200, "name": "Water", "kcal": 0, "protein": 0}
    with TestClient(app) as client:
        assert client.post(path, headers=a, json={**entry, "kcal": 2}).status_code == 422
        for _ in range(2):
            assert client.post(path, headers=a, json=entry).status_code == 200
        assert len(client.get(path, headers=a).json()) == 1
        assert client.get(path, headers=b).json() == []
        assert client.post(path, headers=b, json=entry).status_code == 409
        assert client.delete(path+"/"+entry["id"], headers=b).status_code == 404
        for _ in range(2):
            assert client.delete(path+"/"+entry["id"], headers=a).json()["deleted"]
        assert client.post(path, headers=a, json=entry).json()["deleted"]
        assert client.delete("/api/v1/profile", headers=a).is_success
        assert client.get(path, headers=a).json() == []


def test_catalog_upgrade_is_explicit_and_idempotent():
    from app.db.models import Exercise
    from app.db.upgrade_catalog import upgrade
    from app.db.session import SessionLocal
    with TestClient(app), SessionLocal() as db:
        row = db.query(Exercise).filter_by(slug="push-up").one().animation
        assert row.asset_status == "glb_ready"
        row.asset_status = "procedural_demo"
        row.glb_model_path = "/assets/models/push_up.glb"
        db.commit()
        assert upgrade(db) == ["push-up"]
        assert row.asset_status == "procedural_demo"
        assert upgrade(db, True) == ["push-up"]
        assert upgrade(db) == []


def test_readiness_and_request_id():
    with TestClient(app) as client:
        response = client.get('/api/v1/ready')
        assert response.json() == {'status':'ready'}
        assert len(response.headers['X-Request-ID']) == 32


def test_rotating_public_key_set_refetches_unknown_key(monkeypatch):
    """Exercise the JWT client's public-key cache without contacting a real tenant."""
    import json
    from cryptography.hazmat.primitives.asymmetric import ec
    from app.core import security
    from app.core.config import Settings
    settings = Settings(supabase_url='https://rotation.example', supabase_jwt_secret='')
    keys = [ec.generate_private_key(ec.SECP256R1()) for _ in range(2)]
    uid = uuid.uuid4()
    claims = {'sub':str(uid), 'aud':'authenticated', 'exp':int(time.time())+120,
              'iss':'https://rotation.example/auth/v1'}
    jwks = security._jwks_client(settings.supabase_url)
    public = [{'kid':str(i), 'alg':'ES256', 'use':'sig',
               **json.loads(jwt.algorithms.ECAlgorithm.to_jwk(k.public_key()))} for i,k in enumerate(keys)]
    calls = []
    def fetch(*args, **kwargs):
        idx = min(len(calls),1)
        calls.append(idx)
        result = {'keys':[public[idx]]}
        jwks.jwk_set_cache.put(result)
        return result
    monkeypatch.setattr(jwks, 'fetch_data', fetch)
    try:
        for idx in (0,0,1):
            token = jwt.encode(claims,keys[idx],algorithm='ES256',headers={'kid':str(idx)})
            assert security.verify_supabase_jwt('Bearer '+token,None,settings)==uid
        assert calls == [0,1]
    finally:
        security._jwks_client.cache_clear()


def test_security_headers_and_production_startup_guards(monkeypatch):
    import app.main as main
    from app.core import security

    with TestClient(app) as client:
        ready = client.get("/api/v1/ready")
        assert ready.headers["X-Content-Type-Options"] == "nosniff"
        assert ready.headers["X-Frame-Options"] == "DENY"
        assert ready.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
        assert "Cache-Control" not in ready.headers

        prof = client.get("/api/v1/profile")
        assert prof.status_code == 401
        assert prof.headers["Cache-Control"] == "no-store"

        # Untrusted clients cannot spoof X-Forwarded-For to bypass rate limits
        for _ in range(5):
            r = client.get("/api/v1/health", headers={"X-Forwarded-For": "203.0.113.10, 10.0.0.1"})
            assert r.status_code == 200
        security._RATE_LIMIT_BUCKETS.clear()

    monkeypatch.setattr(main.settings, "app_env", "production")
    monkeypatch.setattr(main.settings, "allow_dev_fallback_auth", True)
    with pytest.raises(RuntimeError, match="ALLOW_DEV_FALLBACK_AUTH"):
        with TestClient(app):
            pass


def test_rate_limit_trusted_proxy_forwarding():
    from pydantic import ValidationError
    from app.core import security
    from app.core.config import Settings, get_settings

    assert Settings().trusted_proxy_cidrs == ""
    with pytest.raises(ValidationError):
        Settings(trusted_proxy_cidrs="not-a-cidr")

    security._RATE_LIMIT_BUCKETS.clear()
    app.dependency_overrides[get_settings] = lambda: Settings(
        app_env="development",
        rate_limit_per_minute=2,
        trusted_proxy_cidrs="10.0.0.0/8, 127.0.0.1/32",
    )
    try:
        # Untrusted peer: X-Forwarded-For is completely ignored even when rotated
        with TestClient(app, client=("198.51.100.5", 50000)) as untrusted_client:
            assert untrusted_client.get("/api/v1/health", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
            assert untrusted_client.get("/api/v1/health", headers={"X-Forwarded-For": "2.2.2.2"}).status_code == 200
            assert untrusted_client.get("/api/v1/health", headers={"X-Forwarded-For": "3.3.3.3"}).status_code == 429

        # Verified trusted proxy: uses rightmost untrusted hop; spoofed left hops cannot evade limits
        with TestClient(app, client=("10.0.0.2", 50000)) as proxy_client:
            assert proxy_client.get("/api/v1/health", headers={"X-Forwarded-For": "1.1.1.1, 203.0.113.9"}).status_code == 200
            assert proxy_client.get("/api/v1/health", headers={"X-Forwarded-For": "8.8.8.8, 203.0.113.9"}).status_code == 200
            assert proxy_client.get("/api/v1/health", headers={"X-Forwarded-For": "9.9.9.9, 203.0.113.9"}).status_code == 429
            # Separate real client forwarded through a trusted hop chain retains its own bucket
            assert proxy_client.get("/api/v1/health", headers={"X-Forwarded-For": "198.51.100.4, 10.0.0.9"}).status_code == 200
            # Malformed X-Forwarded-For falls back to proxy peer IP rather than crashing
            assert proxy_client.get("/api/v1/health", headers={"X-Forwarded-For": "bad-header"}).status_code == 200
    finally:
        security._RATE_LIMIT_BUCKETS.clear()
        app.dependency_overrides.pop(get_settings, None)


def test_gemini_coach_success_and_error_fallback(monkeypatch):
    from google import genai
    from app.core.config import Settings, get_settings

    class _FakeResponse:
        def __init__(self, text):
            self.text = text

    class _FakeModelsSuccess:
        def generate_content(self, model, contents, config):
            assert model == "gemini-2.5-flash"
            return _FakeResponse("Keep your ribs stacked over your pelvis.")

    class _FakeClientSuccess:
        def __init__(self, api_key):
            assert api_key == "test-secret-not-real"
            self.models = _FakeModelsSuccess()

    class _FakeClientFailure:
        def __init__(self, api_key):
            raise RuntimeError(f"upstream outage with {api_key}")

    monkeypatch.setattr(genai, "Client", _FakeClientSuccess)
    app.dependency_overrides[get_settings] = lambda: Settings(
        app_env="development",
        gemini_api_key="test-secret-not-real",
        gemini_model="gemini-2.5-flash",
    )

    try:
        headers = make_bearer(uuid.uuid4())
        with TestClient(app) as client:
            ok_res = client.post("/api/v1/coach/chat", json={"message": "How do I brace for squat?"}, headers=headers)
            assert ok_res.status_code == 200
            ok_body = ok_res.json()
            assert ok_body["source"] == "gemini"
            assert ok_body["safety_flagged"] is False
            assert "ribs stacked" in ok_body["reply"]

            # Upstream exception degrades cleanly to deterministic fallback and never leaks credentials
            monkeypatch.setattr(genai, "Client", _FakeClientFailure)
            err_res = client.post("/api/v1/coach/chat", json={"message": "Summarize plank form"}, headers=headers)
            assert err_res.status_code == 200
            err_body = err_res.json()
            assert err_body["source"] == "deterministic_fallback"
            assert "test-secret-not-real" not in err_body["reply"]

            # Safety guardrail still takes precedence even with an active Gemini key
            pain_res = client.post("/api/v1/coach/chat", json={"message": "Sharp shoulder pain on press"}, headers=headers)
            assert pain_res.status_code == 200
            assert pain_res.json()["safety_flagged"] is True
            assert pain_res.json()["source"] == "deterministic_fallback"
    finally:
        app.dependency_overrides.pop(get_settings, None)


def test_database_url_normalization():
    from app.core.config import Settings, normalize_database_url

    assert normalize_database_url("postgres://u:p@host:5432/db") == "postgresql+psycopg://u:p@host:5432/db"
    assert normalize_database_url("postgresql://u:p@host:5432/db") == "postgresql+psycopg://u:p@host:5432/db"
    assert normalize_database_url("postgresql+psycopg://u:p@host:5432/db") == "postgresql+psycopg://u:p@host:5432/db"
    assert normalize_database_url("sqlite:///./fitsim_dev.db") == "sqlite:///./fitsim_dev.db"
    cfg = Settings(database_url="postgresql://user:pass@db.example.co:5432/postgres?sslmode=require")
    assert cfg.database_url.startswith("postgresql+psycopg://")
