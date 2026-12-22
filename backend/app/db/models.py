import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    Uuid,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Profile(Base):
    __tablename__ = "profiles"
    __table_args__ = (UniqueConstraint("email"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    age: Mapped[int] = mapped_column(Integer, default=26)
    height_cm: Mapped[float] = mapped_column(Float, default=175.0)
    weight_kg: Mapped[float] = mapped_column(Float, default=72.0)
    fitness_goal: Mapped[str] = mapped_column(String(40), default="general_fitness")
    experience_level: Mapped[str] = mapped_column(String(30), default="beginner")
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    preferences: Mapped["UserPreference | None"] = relationship(
        back_populates="profile", cascade="all, delete-orphan", uselist=False
    )


class UserPreference(Base):
    __tablename__ = "user_preferences"
    __table_args__ = (UniqueConstraint("user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), unique=True, index=True
    )
    available_equipment: Mapped[list] = mapped_column(JSON, default=list)
    preferred_days: Mapped[list] = mapped_column(JSON, default=list)
    session_duration_minutes: Mapped[int] = mapped_column(Integer, default=45)
    exercise_preferences: Mapped[list] = mapped_column(JSON, default=list)
    physical_limitations: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    profile: Mapped[Profile] = relationship(back_populates="preferences")


class MuscleGroup(Base):
    __tablename__ = "muscle_groups"
    __table_args__ = (UniqueConstraint("slug"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    region: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    function_summary: Mapped[str] = mapped_column(Text, nullable=False)
    training_tip: Mapped[str] = mapped_column(Text, nullable=False)


class Exercise(Base):
    __tablename__ = "exercises"
    __table_args__ = (UniqueConstraint("slug"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty: Mapped[str] = mapped_column(String(30), index=True, nullable=False)
    equipment: Mapped[list] = mapped_column(JSON, default=list)
    movement_pattern: Mapped[str] = mapped_column(String(50), nullable=False)
    is_unilateral: Mapped[bool] = mapped_column(Boolean, default=False)
    is_bodyweight: Mapped[bool] = mapped_column(Boolean, default=False)
    instructions: Mapped[list] = mapped_column(JSON, default=list)
    common_mistakes: Mapped[list] = mapped_column(JSON, default=list)
    breathing_guidance: Mapped[str] = mapped_column(Text, default="")
    safety_considerations: Mapped[str] = mapped_column(Text, default="")
    alternatives: Mapped[list] = mapped_column(JSON, default=list)
    pose_config: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    animation: Mapped["ExerciseAnimation | None"] = relationship(
        back_populates="exercise", cascade="all, delete-orphan", uselist=False
    )
    muscles: Mapped[list["ExerciseMuscle"]] = relationship(
        back_populates="exercise", cascade="all, delete-orphan"
    )


class ExerciseMuscle(Base):
    __tablename__ = "exercise_muscles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("exercises.id", ondelete="CASCADE"), index=True
    )
    muscle_group_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("muscle_groups.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # primary | secondary

    exercise: Mapped[Exercise] = relationship(back_populates="muscles")
    muscle_group: Mapped[MuscleGroup] = relationship()


class ExerciseAnimation(Base):
    __tablename__ = "exercise_animations"
    __table_args__ = (UniqueConstraint("exercise_id"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("exercises.id", ondelete="CASCADE"), unique=True, index=True
    )
    asset_status: Mapped[str] = mapped_column(String(30), default="procedural_demo")
    glb_model_path: Mapped[str] = mapped_column(String(255), nullable=False)
    glb_clip_name: Mapped[str] = mapped_column(String(120), nullable=False)
    equipment_model: Mapped[str] = mapped_column(String(50), default="none")
    duration_seconds: Mapped[float] = mapped_column(Float, default=3.0)
    default_camera_preset: Mapped[str] = mapped_column(String(30), default="perspective")
    target_muscle_mesh_ids: Mapped[list] = mapped_column(JSON, default=list)
    phases: Mapped[list] = mapped_column(JSON, default=list)
    joint_definitions: Mapped[list] = mapped_column(JSON, default=list)
    anatomical_validation_note: Mapped[str] = mapped_column(Text, default="")

    exercise: Mapped[Exercise] = relationship(back_populates="animation")


class WorkoutPlan(Base):
    __tablename__ = "workout_plans"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    split_type: Mapped[str] = mapped_column(String(40), nullable=False)
    goal: Mapped[str] = mapped_column(String(40), nullable=False)
    experience_level: Mapped[str] = mapped_column(String(30), nullable=False)
    days_per_week: Mapped[int] = mapped_column(Integer, default=3)
    rationale: Mapped[str] = mapped_column(Text, default="")
    progression_rule: Mapped[str] = mapped_column(Text, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    days: Mapped[list["WorkoutDay"]] = relationship(
        back_populates="plan", cascade="all, delete-orphan"
    )


class WorkoutDay(Base):
    __tablename__ = "workout_days"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    plan_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("workout_plans.id", ondelete="CASCADE"), index=True
    )
    day_index: Mapped[int] = mapped_column(Integer, nullable=False)
    day_name: Mapped[str] = mapped_column(String(20), nullable=False)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    is_rest_day: Mapped[bool] = mapped_column(Boolean, default=False)
    warmup_guidance: Mapped[str] = mapped_column(Text, default="")
    estimated_minutes: Mapped[int] = mapped_column(Integer, default=45)

    plan: Mapped[WorkoutPlan] = relationship(back_populates="days")
    exercises: Mapped[list["WorkoutPlanExercise"]] = relationship(
        back_populates="day", cascade="all, delete-orphan"
    )


class WorkoutPlanExercise(Base):
    __tablename__ = "workout_plan_exercises"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    workout_day_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("workout_days.id", ondelete="CASCADE"), index=True
    )
    exercise_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    sets: Mapped[int] = mapped_column(Integer, default=3)
    rep_range: Mapped[str] = mapped_column(String(30), default="8-12")
    target_reps: Mapped[int] = mapped_column(Integer, default=10)
    rest_seconds: Mapped[int] = mapped_column(Integer, default=90)
    intensity_guidance: Mapped[str] = mapped_column(String(160), default="")
    target_muscles: Mapped[list] = mapped_column(JSON, default=list)
    alternatives: Mapped[list] = mapped_column(JSON, default=list)
    progression_note: Mapped[str] = mapped_column(Text, default="")

    day: Mapped[WorkoutDay] = relationship(back_populates="exercises")


class WorkoutSession(Base):
    __tablename__ = "workout_sessions"
    __table_args__ = (Index("ix_workout_sessions_user_status", "user_id", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    plan_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("workout_plans.id", ondelete="SET NULL"), nullable=True
    )
    day_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    perceived_difficulty: Mapped[str | None] = mapped_column(String(30), nullable=True)
    total_volume_kg: Mapped[float] = mapped_column(Float, default=0.0)
    notes: Mapped[str] = mapped_column(Text, default="")

    sets: Mapped[list["WorkoutSet"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class WorkoutSet(Base):
    __tablename__ = "workout_sets"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("workout_sessions.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    exercise_slug: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    set_number: Mapped[int] = mapped_column(Integer, nullable=False)
    reps: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    weight_kg: Mapped[float] = mapped_column(Float, default=0.0)
    rpe: Mapped[float | None] = mapped_column(Float, nullable=True)
    tracking_source: Mapped[str] = mapped_column(String(20), default="manual")
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    session: Mapped[WorkoutSession] = relationship(back_populates="sets")


class PoseSessionSummary(Base):
    __tablename__ = "pose_session_summaries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    exercise_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    total_reps: Mapped[int] = mapped_column(Integer, default=0)
    valid_reps: Mapped[int] = mapped_column(Integer, default=0)
    average_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    form_feedback_items: Mapped[list] = mapped_column(JSON, default=list)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PersonalRecord(Base):
    __tablename__ = "personal_records"
    __table_args__ = (Index("ix_personal_records_user_ex", "user_id", "exercise_slug", unique=True),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    exercise_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    best_weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    best_reps: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_1rm_kg: Mapped[float] = mapped_column(Float, nullable=False)
    achieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class BodyMeasurement(Base):
    __tablename__ = "body_measurements"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AiConversation(Base):
    __tablename__ = "ai_conversations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(160), default="FitSim Coaching Session")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    messages: Mapped[list["AiMessage"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan"
    )


class AiMessage(Base):
    __tablename__ = "ai_messages"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("ai_conversations.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str] = mapped_column(String(40), default="gemini")
    safety_flagged: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    conversation: Mapped[AiConversation] = relationship(back_populates="messages")


class JournalEntry(Base):
    __tablename__ = "journal_entries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    data: Mapped[dict] = mapped_column(JSON, nullable=False)
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)
