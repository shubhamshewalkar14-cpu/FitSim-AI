import uuid
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


FitnessGoal = Literal["muscle_gain", "fat_loss", "strength", "general_fitness", "endurance"]
TrainingLevel = Literal["beginner", "intermediate", "advanced"]
SplitType = Literal["full_body", "upper_lower", "push_pull_legs", "bodyweight", "custom"]


class ProfileUpdate(BaseModel):
    email: Optional[str] = None
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    age: Optional[int] = Field(default=None, ge=14, le=100)
    height_cm: Optional[float] = Field(default=None, ge=100, le=250)
    weight_kg: Optional[float] = Field(default=None, ge=25, le=300)
    fitness_goal: Optional[FitnessGoal] = None
    experience_level: Optional[TrainingLevel] = None
    onboarding_completed: Optional[bool] = None
    available_equipment: Optional[List[str]] = None
    preferred_days: Optional[List[str]] = None
    session_duration_minutes: Optional[int] = Field(default=None, ge=15, le=180)
    exercise_preferences: Optional[List[str]] = None
    physical_limitations: Optional[str] = Field(default=None, max_length=500)


class ProfileResponse(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    age: int
    height_cm: float
    weight_kg: float
    fitness_goal: str
    experience_level: str
    onboarding_completed: bool
    available_equipment: List[str]
    preferred_days: List[str]
    session_duration_minutes: int
    exercise_preferences: List[str]
    physical_limitations: str


class PlanGenerateRequest(BaseModel):
    split_type: Optional[SplitType] = None
    custom_name: Optional[str] = Field(default=None, max_length=140)
    custom_exercise_slugs: Optional[List[str]] = None


class PlanUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, max_length=160)
    is_active: Optional[bool] = None


class SessionCreateRequest(BaseModel):
    plan_id: Optional[uuid.UUID] = None
    day_id: Optional[uuid.UUID] = None
    title: str = Field(min_length=1, max_length=160)


class SetCreateRequest(BaseModel):
    exercise_slug: str = Field(min_length=1, max_length=80)
    set_number: int = Field(ge=1, le=50)
    reps: int = Field(ge=1, le=500)
    weight_kg: float = Field(default=0.0, ge=0.0, le=1000.0)
    rpe: Optional[float] = Field(default=None, ge=1.0, le=10.0)
    tracking_source: Literal["manual", "live_pose"] = "manual"


class SessionCompleteRequest(BaseModel):
    duration_seconds: int = Field(ge=0, le=86400)
    perceived_difficulty: Optional[Literal["easy", "moderate", "hard", "very_hard"]] = "moderate"
    notes: str = Field(default="", max_length=1000)


class PoseSummaryCreateRequest(BaseModel):
    exercise_slug: str = Field(min_length=1, max_length=80)
    total_reps: int = Field(ge=0, le=1000)
    valid_reps: int = Field(ge=0, le=1000)
    average_confidence: float = Field(ge=0.0, le=1.0)
    form_feedback_items: List[str] = Field(default_factory=list)
    duration_seconds: int = Field(ge=0, le=86400)


class BodyMeasurementCreateRequest(BaseModel):
    weight_kg: float = Field(ge=25.0, le=300.0)
    notes: str = Field(default="", max_length=400)


class CoachChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: Optional[uuid.UUID] = None
    context: Optional[Dict[str, Any]] = None


class CoachChatResponse(BaseModel):
    conversation_id: uuid.UUID
    reply: str
    source: Literal["gemini", "deterministic_fallback"]
    safety_flagged: bool
    created_at: datetime
