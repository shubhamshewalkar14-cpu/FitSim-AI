"""Initial FitSim AI normalized schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-13
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "profiles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("age", sa.Integer(), nullable=False, server_default="26"),
        sa.Column("height_cm", sa.Float(), nullable=False, server_default="175"),
        sa.Column("weight_kg", sa.Float(), nullable=False, server_default="72"),
        sa.Column("fitness_goal", sa.String(40), nullable=False, server_default="general_fitness"),
        sa.Column("experience_level", sa.String(30), nullable=False, server_default="beginner"),
        sa.Column("onboarding_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_profiles_email", "profiles", ["email"], unique=True)

    op.create_table(
        "user_preferences",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), unique=True, nullable=False),
        sa.Column("available_equipment", sa.JSON(), nullable=False),
        sa.Column("preferred_days", sa.JSON(), nullable=False),
        sa.Column("session_duration_minutes", sa.Integer(), nullable=False, server_default="45"),
        sa.Column("exercise_preferences", sa.JSON(), nullable=False),
        sa.Column("physical_limitations", sa.Text(), nullable=False, server_default=""),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "muscle_groups",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("slug", sa.String(50), unique=True, nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("region", sa.String(40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("function_summary", sa.Text(), nullable=False),
        sa.Column("training_tip", sa.Text(), nullable=False),
    )

    op.create_table(
        "exercises",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("slug", sa.String(80), unique=True, nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("difficulty", sa.String(30), nullable=False),
        sa.Column("equipment", sa.JSON(), nullable=False),
        sa.Column("movement_pattern", sa.String(50), nullable=False),
        sa.Column("is_unilateral", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_bodyweight", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("instructions", sa.JSON(), nullable=False),
        sa.Column("common_mistakes", sa.JSON(), nullable=False),
        sa.Column("breathing_guidance", sa.Text(), nullable=False),
        sa.Column("safety_considerations", sa.Text(), nullable=False),
        sa.Column("alternatives", sa.JSON(), nullable=False),
        sa.Column("pose_config", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "exercise_muscles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("exercise_id", sa.Uuid(), sa.ForeignKey("exercises.id", ondelete="CASCADE"), nullable=False),
        sa.Column("muscle_group_id", sa.Uuid(), sa.ForeignKey("muscle_groups.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
    )

    op.create_table(
        "exercise_animations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("exercise_id", sa.Uuid(), sa.ForeignKey("exercises.id", ondelete="CASCADE"), unique=True, nullable=False),
        sa.Column("asset_status", sa.String(30), nullable=False),
        sa.Column("glb_model_path", sa.String(255), nullable=False),
        sa.Column("glb_clip_name", sa.String(120), nullable=False),
        sa.Column("equipment_model", sa.String(50), nullable=False),
        sa.Column("duration_seconds", sa.Float(), nullable=False),
        sa.Column("default_camera_preset", sa.String(30), nullable=False),
        sa.Column("target_muscle_mesh_ids", sa.JSON(), nullable=False),
        sa.Column("phases", sa.JSON(), nullable=False),
        sa.Column("joint_definitions", sa.JSON(), nullable=False),
        sa.Column("anatomical_validation_note", sa.Text(), nullable=False),
    )

    op.create_table(
        "workout_plans",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("split_type", sa.String(40), nullable=False),
        sa.Column("goal", sa.String(40), nullable=False),
        sa.Column("experience_level", sa.String(30), nullable=False),
        sa.Column("days_per_week", sa.Integer(), nullable=False),
        sa.Column("rationale", sa.Text(), nullable=False),
        sa.Column("progression_rule", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "workout_days",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("plan_id", sa.Uuid(), sa.ForeignKey("workout_plans.id", ondelete="CASCADE"), nullable=False),
        sa.Column("day_index", sa.Integer(), nullable=False),
        sa.Column("day_name", sa.String(20), nullable=False),
        sa.Column("title", sa.String(140), nullable=False),
        sa.Column("is_rest_day", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("warmup_guidance", sa.Text(), nullable=False),
        sa.Column("estimated_minutes", sa.Integer(), nullable=False),
    )

    op.create_table(
        "workout_plan_exercises",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("workout_day_id", sa.Uuid(), sa.ForeignKey("workout_days.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exercise_slug", sa.String(80), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column("sets", sa.Integer(), nullable=False),
        sa.Column("rep_range", sa.String(30), nullable=False),
        sa.Column("target_reps", sa.Integer(), nullable=False),
        sa.Column("rest_seconds", sa.Integer(), nullable=False),
        sa.Column("intensity_guidance", sa.String(160), nullable=False),
        sa.Column("target_muscles", sa.JSON(), nullable=False),
        sa.Column("alternatives", sa.JSON(), nullable=False),
        sa.Column("progression_note", sa.Text(), nullable=False),
    )

    op.create_table(
        "workout_sessions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan_id", sa.Uuid(), sa.ForeignKey("workout_plans.id", ondelete="SET NULL"), nullable=True),
        sa.Column("day_id", sa.Uuid(), nullable=True),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("perceived_difficulty", sa.String(30), nullable=True),
        sa.Column("total_volume_kg", sa.Float(), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
    )

    op.create_table(
        "workout_sets",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exercise_slug", sa.String(80), nullable=False),
        sa.Column("set_number", sa.Integer(), nullable=False),
        sa.Column("reps", sa.Integer(), nullable=False),
        sa.Column("weight_kg", sa.Float(), nullable=False),
        sa.Column("rpe", sa.Float(), nullable=True),
        sa.Column("tracking_source", sa.String(20), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "pose_session_summaries",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exercise_slug", sa.String(80), nullable=False),
        sa.Column("total_reps", sa.Integer(), nullable=False),
        sa.Column("valid_reps", sa.Integer(), nullable=False),
        sa.Column("average_confidence", sa.Float(), nullable=False),
        sa.Column("form_feedback_items", sa.JSON(), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "personal_records",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exercise_slug", sa.String(80), nullable=False),
        sa.Column("best_weight_kg", sa.Float(), nullable=False),
        sa.Column("best_reps", sa.Integer(), nullable=False),
        sa.Column("estimated_1rm_kg", sa.Float(), nullable=False),
        sa.Column("achieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "body_measurements",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("weight_kg", sa.Float(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "ai_conversations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "ai_messages",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("conversation_id", sa.Uuid(), sa.ForeignKey("ai_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source", sa.String(40), nullable=False),
        sa.Column("safety_flagged", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    for table in [
        "ai_messages",
        "ai_conversations",
        "body_measurements",
        "personal_records",
        "pose_session_summaries",
        "workout_sets",
        "workout_sessions",
        "workout_plan_exercises",
        "workout_days",
        "workout_plans",
        "exercise_animations",
        "exercise_muscles",
        "exercises",
        "muscle_groups",
        "user_preferences",
        "profiles",
    ]:
        op.drop_table(table)
