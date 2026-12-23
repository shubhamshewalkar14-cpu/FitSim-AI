import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import AwareDatetime, field_validator, BaseModel, Field, model_validator


FitnessGoal = Literal["muscle_gain", "recomposition", "fat_loss", "strength", "general_fitness", "endurance"]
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
    id: Optional[uuid.UUID] = None
    day_ids: Optional[List[uuid.UUID]] = Field(default=None, min_length=7, max_length=7)
    split_type: Optional[SplitType] = None
    custom_name: Optional[str] = Field(default=None, max_length=140)
    custom_exercise_slugs: Optional[List[str]] = None

    @model_validator(mode='after')
    def unique_day_ids(self):
        if self.day_ids and len(set(self.day_ids)) != 7:
            raise ValueError('Day identifiers must be unique.')
        return self


class PlanUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, max_length=160)
    is_active: Optional[bool] = None


class PlannedExerciseUpdate(BaseModel):
    exercise_slug: str = Field(min_length=1, max_length=80)
    sets: int = Field(ge=1, le=20)
    rep_range: str = Field(max_length=30)
    target_reps: int = Field(ge=1, le=500)
    rest_seconds: int = Field(ge=0, le=900)
    intensity_guidance: str = Field(default='', max_length=160)
    progression_note: str = Field(default='', max_length=1000)


class PlanDayUpdateRequest(BaseModel):
    exercises: List[PlannedExerciseUpdate] = Field(max_length=30)


class OccurrenceRequest(BaseModel):
    @field_validator('started_at', 'completed_at', check_fields=False)
    @classmethod
    def check_time(cls, value):
        if value is None:
            return None
        if value > datetime.now(timezone.utc) + timedelta(minutes=10):
            raise ValueError('Check device time before syncing future events.')
        return value.astimezone(timezone.utc)


class SessionCreateRequest(OccurrenceRequest):
    started_at: Optional[AwareDatetime] = None
    id: Optional[uuid.UUID] = None
    plan_id: Optional[uuid.UUID] = None
    day_id: Optional[uuid.UUID] = None
    title: str = Field(min_length=1, max_length=160)


class SetCreateRequest(OccurrenceRequest):
    completed_at: Optional[AwareDatetime] = None
    id: Optional[uuid.UUID] = None
    exercise_slug: str = Field(min_length=1, max_length=80)
    set_number: int = Field(ge=1, le=50)
    reps: int = Field(ge=0, le=500)
    duration_seconds: Optional[int] = Field(default=None, ge=1, le=3600)
    weight_kg: float = Field(default=0.0, ge=0.0, le=1000.0)
    rpe: Optional[float] = Field(default=None, ge=1.0, le=10.0)
    tracking_source: Literal["manual", "live_pose"] = "manual"

    @model_validator(mode='after')
    def validate_measurement(self):
        if self.duration_seconds is not None:
            if self.reps != 0:
                raise ValueError('Timed holds require zero reps.')
        elif self.reps < 1:
            raise ValueError('Repetition sets require at least one rep.')
        return self


class SessionCompleteRequest(OccurrenceRequest):
    completed_at: Optional[AwareDatetime] = None
    duration_seconds: int = Field(ge=0, le=86400)
    perceived_difficulty: Optional[Literal["easy", "moderate", "hard", "very_hard"]] = "moderate"
    notes: str = Field(default="", max_length=1000)


class PoseSummaryCreateRequest(BaseModel):
    id: Optional[uuid.UUID] = None
    exercise_slug: str = Field(min_length=1, max_length=80)
    total_reps: int = Field(ge=0, le=1000)
    valid_reps: int = Field(ge=0, le=1000)
    average_confidence: float = Field(ge=0.0, le=1.0)
    form_feedback_items: List[str] = Field(default_factory=list)
    duration_seconds: int = Field(ge=0, le=86400)

    @model_validator(mode='after')
    def valid_counts(self):
        if self.valid_reps > self.total_reps:
            raise ValueError('Valid reps cannot exceed total reps.')
        return self


class BodyMeasurementCreateRequest(BaseModel):
    id: Optional[uuid.UUID] = None
    weight_kg: float = Field(ge=25.0, le=300.0)
    notes: str = Field(default="", max_length=400)


class PlanScheduleUpdate(BaseModel):
    previous_day_ids: List[uuid.UUID] = Field(min_length=7, max_length=7)
    day_ids: List[uuid.UUID] = Field(min_length=7, max_length=7)

    @model_validator(mode='after')
    def same_days(self):
        if len(set(self.day_ids)) != 7 or set(self.day_ids) != set(self.previous_day_ids):
            raise ValueError('Reorder the seven existing days without adding or removing any.')
        return self


class CoachCheckIn(BaseModel):
    # Profile, history and eligibility come exclusively from the authenticated account.
    readiness: Literal['normal', 'reduced', 'rest'] = 'normal'
    programWeek: int = Field(default=0, ge=0, le=4)
    weekday: Optional[Literal['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']] = None
    currentExercise: Optional[str] = Field(default=None, max_length=80)


class CoachChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: Optional[uuid.UUID] = None
    context: Optional[CoachCheckIn] = None


class CoachChatResponse(BaseModel):
    conversation_id: uuid.UUID
    reply: str
    source: Literal["gemini", "deterministic_fallback"]
    safety_flagged: bool
    created_at: datetime
