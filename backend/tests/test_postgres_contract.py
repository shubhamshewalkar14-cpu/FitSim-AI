"""Opt-in verification against a dedicated disposable PostgreSQL database."""
import os
import subprocess
import sys
import uuid
import pytest
from sqlalchemy import create_engine, text


@pytest.mark.skipif(not os.getenv('TEST_POSTGRES_URL'), reason='Disposable PostgreSQL service not supplied')
def test_postgres_migrations_and_constraints():
    url = os.environ['TEST_POSTGRES_URL']
    env = dict(os.environ, DATABASE_URL=url)
    for args in (['upgrade', 'head'], ['check']):
        result = subprocess.run([sys.executable, '-m', 'alembic', *args], env=env, capture_output=True, text=True)
        assert result.returncode == 0, result.stdout + result.stderr
    engine = create_engine(url)
    from app.db.models import Profile, WorkoutSession, WorkoutSet
    from sqlalchemy.orm import Session
    with Session(engine) as db:
        user = Profile(id=uuid.uuid4(), email=f'{uuid.uuid4()}@migration.test', full_name='Contract Test')
        db.add(user)
        db.flush()
        session = WorkoutSession(user_id=user.id, title='Contract')
        db.add(session)
        db.flush()
        logged = WorkoutSet(user_id=user.id, session_id=session.id, exercise_slug='plank', set_number=1, reps=0, duration_seconds=40)
        db.add(logged)
        db.flush()
        db.execute(text('DELETE FROM profiles WHERE id = :id'), {'id': user.id})
        assert db.execute(text('SELECT count(*) FROM workout_sets WHERE id = :id'), {'id': logged.id}).scalar() == 0
        db.rollback()  # No contract-test records retained.
    engine.dispose()
