"""Bring the initial schema indexes into parity without changing user rows."""
from alembic import context, op
import sqlalchemy as sa

revision = "0002_model_indexes"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None

INDEXES = [
    ("ai_conversations", "user_id", False),
    ("ai_messages", "conversation_id", False),
    ("body_measurements", "user_id", False),
    ("exercise_animations", "exercise_id", True),
    ("exercise_muscles", "exercise_id", False),
    ("exercise_muscles", "muscle_group_id", False),
    ("exercises", "difficulty", False),
    ("exercises", "slug", True),
    ("muscle_groups", "slug", True),
    ("personal_records", "user_id", False),
    ("pose_session_summaries", "user_id", False),
    ("user_preferences", "user_id", True),
    ("workout_days", "plan_id", False),
    ("workout_plan_exercises", "workout_day_id", False),
    ("workout_plans", "user_id", False),
    ("workout_sessions", "user_id", False),
    ("workout_sets", "exercise_slug", False),
    ("workout_sets", "session_id", False),
    ("workout_sets", "user_id", False),
]


def upgrade():
    # SQL generation has no live rows to inspect. The unique index below
    # still rejects duplicates when the generated script is executed.
    if not context.is_offline_mode():
        duplicates = op.get_bind().execute(sa.text(
            "SELECT user_id, exercise_slug FROM personal_records "
            "GROUP BY user_id, exercise_slug HAVING COUNT(*) > 1"
        )).first()
        if duplicates:
            raise RuntimeError("Duplicate personal-record keys: review a database backup before migration; no rows were removed.")
    for table, column, unique in INDEXES:
        op.create_index(f"ix_{table}_{column}", table, [column], unique=unique)
    op.create_index("ix_personal_records_user_ex", "personal_records", ["user_id", "exercise_slug"], unique=True)
    op.create_index("ix_workout_sessions_user_status", "workout_sessions", ["user_id", "status"])


def downgrade():
    op.drop_index("ix_workout_sessions_user_status", table_name="workout_sessions")
    op.drop_index("ix_personal_records_user_ex", table_name="personal_records")
    for table, column, _ in reversed(INDEXES):
        op.drop_index(f"ix_{table}_{column}", table_name=table)
