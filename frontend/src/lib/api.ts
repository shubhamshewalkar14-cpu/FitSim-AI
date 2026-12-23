import type {JournalEntry} from './deviceData';
import { supabase } from '@/lib/supabase';
import type {
  BodyMeasurement,
  EquipmentType,
  FitnessGoal,
  MuscleGroupId,
  PoseSessionSummary,
  SplitType,
  TrainingLevel,
  UserProfile,
  WorkoutDay,
  WorkoutPlan,
  WorkoutSessionRecord,
} from '@/types/fitness';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000/api/v1';

async function getAuthHeaders(devUserId?: string): Promise<Record<string, string>> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (devUserId && data.session?.user.id !== devUserId) throw new Error('Account changed; sync paused.');
    const token = data.session?.access_token;
    if (token) {
      return { Authorization: `Bearer ${token}` };
    }
    return {}; // Never reuse another identity when hosted auth is configured.
  }
  const localToken = localStorage.getItem('fitsim_access_token');
  if (localToken) {
    return { Authorization: `Bearer ${localToken}` };
  }
  if (import.meta.env.DEV && devUserId) {
    return { 'X-Dev-User-Id': devUserId };
  }
  return {};
}

export class ApiError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  signal?: AbortSignal,
  devUserId?: string
): Promise<T> {
  const authHeaders = await getAuthHeaders(devUserId);
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    signal: signal ?? AbortSignal.timeout(20_000),
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new ApiError(text || `HTTP ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}

interface BackendProfileDto {
  id: string;
  email: string;
  full_name: string;
  age: number;
  height_cm: number;
  weight_kg: number;
  fitness_goal: FitnessGoal;
  experience_level: TrainingLevel;
  onboarding_completed: boolean;
  available_equipment: EquipmentType[];
  preferred_days: string[];
  session_duration_minutes: number;
  exercise_preferences: string[];
  physical_limitations: string;
}

interface BackendPlanDto {
  id: string;
  name: string;
  split_type: SplitType;
  goal: FitnessGoal;
  experience_level: TrainingLevel;
  days_per_week: number;
  rationale: string;
  progression_rule: string;
  is_active: boolean;
  created_at: string;
  days: Array<{
    id: string;
    day_index: number;
    day_name: string;
    title: string;
    is_rest_day: boolean;
    warmup_guidance: string;
    estimated_minutes: number;
    exercises: Array<{
      id: string;
      exercise_slug: string;
      order_index: number;
      sets: number;
      rep_range: string;
      target_reps: number;
      rest_seconds: number;
      intensity_guidance: string;
      target_muscles: MuscleGroupId[];
      alternatives: string[];
      progression_note: string;
    }>;
  }>;
}

interface BackendSessionDto {
  plan_id?: string | null;
  day_id?: string | null;
  notes?: string;
  id: string;
  title: string;
  status: 'in_progress' | 'paused' | 'completed' | 'abandoned';
  started_at: string;
  completed_at: string | null;
  duration_seconds: number;
  perceived_difficulty?: 'easy' | 'moderate' | 'hard' | 'very_hard';
  total_volume_kg: number;
  sets: Array<{
    duration_seconds?: number | null;
    completed_at?: string;
    id: string;
    exercise_slug: string;
    set_number: number;
    reps: number;
    weight_kg: number;
    rpe?: number|null;
    tracking_source: 'manual' | 'live_pose';
  }>;
}

export function mapProfileFromBackend(dto: BackendProfileDto): UserProfile {
  return {
    id: dto.id,
    email: dto.email,
    fullName: dto.full_name,
    age: dto.age,
    heightCm: dto.height_cm,
    weightKg: dto.weight_kg,
    fitnessGoal: dto.fitness_goal,
    experienceLevel: dto.experience_level,
    onboardingCompleted: dto.onboarding_completed,
    availableEquipment: dto.available_equipment,
    preferredDays: dto.preferred_days,
    sessionDurationMinutes: dto.session_duration_minutes,
    exercisePreferences: dto.exercise_preferences,
    physicalLimitations: dto.physical_limitations,
    isDemoMode: false,
  };
}

export function mapPlanFromBackend(dto: BackendPlanDto): WorkoutPlan {
  return {
    id: dto.id,
    name: dto.name,
    splitType: dto.split_type,
    goal: dto.goal,
    experienceLevel: dto.experience_level,
    daysPerWeek: dto.days_per_week,
    rationale: dto.rationale,
    progressionRule: dto.progression_rule,
    isActive: dto.is_active,
    createdAt: dto.created_at,
    days: dto.days.map(
      (d): WorkoutDay => ({
        id: d.id,
        dayIndex: d.day_index,
        dayName: d.day_name,
        title: d.title,
        isRestDay: d.is_rest_day,
        warmupGuidance: d.warmup_guidance,
        estimatedMinutes: d.estimated_minutes,
        exercises: d.exercises.map((ex) => ({
          id: ex.id,
          exerciseId: ex.exercise_slug,
          orderIndex: ex.order_index,
          sets: ex.sets,
          repRange: ex.rep_range,
          targetReps: ex.target_reps,
          restSeconds: ex.rest_seconds,
          intensityGuidance: ex.intensity_guidance,
          targetMuscles: ex.target_muscles,
          alternatives: ex.alternatives,
          progressionNote: ex.progression_note,
        })),
      })
    ),
  };
}

export function mapSessionFromBackend(dto: BackendSessionDto): WorkoutSessionRecord {
  return {
    planId: dto.plan_id ?? undefined,
    dayId: dto.day_id ?? undefined,
    notes: dto.notes,
    id: dto.id,
    title: dto.title,
    status: dto.status,
    startedAt: dto.started_at,
    completedAt: dto.completed_at ?? undefined,
    durationSeconds: dto.duration_seconds,
    perceivedDifficulty: dto.perceived_difficulty,
    totalVolumeKg: dto.total_volume_kg,
    sets: dto.sets.map((s) => ({
      durationSeconds: s.duration_seconds ?? undefined,
      id: s.id,
      exerciseId: s.exercise_slug,
      setNumber: s.set_number,
      reps: s.reps,
      weightKg: s.weight_kg,
      rpe:s.rpe??undefined,
      trackingSource: s.tracking_source,
      completedAt: s.completed_at ?? dto.completed_at ?? dto.started_at,
    })),
  };
}

export const apiClient = {
  async getJournal(user:string,signal:AbortSignal){
    const result:JournalEntry[]=[];
    for(let offset=0;;offset+=200){
      const rows=await request<JournalEntry[]>('/journal?offset='+offset,{},signal,user);
      result.push(...rows);
      if(rows.length<200)return result;
    }
  },
  saveJournal(entry:JournalEntry,user:string){
    return entry.deleted? request<JournalEntry>('/journal/'+entry.id,{method:'DELETE'},undefined,user):
      request<JournalEntry>('/journal',{method:'POST',body:JSON.stringify(entry)},undefined,user);
  },
  health: (signal?: AbortSignal) => request<{ status: string }>('/health', {}, signal),

  getProfile: async (devUserId?: string, signal?: AbortSignal): Promise<UserProfile> => {
    const dto = await request<BackendProfileDto>('/profile', {}, signal, devUserId);
    return mapProfileFromBackend(dto);
  },

  updateProfile: async (
    payload: Partial<UserProfile>,
    devUserId?: string
  ): Promise<UserProfile> => {
    const body: Record<string, unknown> = {};
    if (payload.email !== undefined) body.email = payload.email;
    if (payload.fullName !== undefined) body.full_name = payload.fullName;
    if (payload.age !== undefined) body.age = payload.age;
    if (payload.heightCm !== undefined) body.height_cm = payload.heightCm;
    if (payload.weightKg !== undefined) body.weight_kg = payload.weightKg;
    if (payload.fitnessGoal !== undefined) body.fitness_goal = payload.fitnessGoal;
    if (payload.experienceLevel !== undefined) body.experience_level = payload.experienceLevel;
    if (payload.onboardingCompleted !== undefined)
      body.onboarding_completed = payload.onboardingCompleted;
    if (payload.availableEquipment !== undefined)
      body.available_equipment = payload.availableEquipment;
    if (payload.preferredDays !== undefined) body.preferred_days = payload.preferredDays;
    if (payload.sessionDurationMinutes !== undefined)
      body.session_duration_minutes = payload.sessionDurationMinutes;
    if (payload.exercisePreferences !== undefined)
      body.exercise_preferences = payload.exercisePreferences;
    if (payload.physicalLimitations !== undefined)
      body.physical_limitations = payload.physicalLimitations;

    const dto = await request<BackendProfileDto>(
      '/profile',
      { method: 'PUT', body: JSON.stringify(body) },
      undefined,
      devUserId
    );
    return mapProfileFromBackend(dto);
  },

  generateWorkoutPlan: async (
    payload: {
      id?: string;
      dayIds?: string[];
      splitType?: string;
      customName?: string;
      customExerciseIds?: string[];
    },
    devUserId?: string
  ): Promise<WorkoutPlan> => {
    const dto = await request<BackendPlanDto>(
      '/workout-plans/generate',
      {
        method: 'POST',
        body: JSON.stringify({
          split_type: payload.splitType,
          id: payload.id,
          day_ids: payload.dayIds,
          custom_name: payload.customName,
          custom_exercise_slugs: payload.customExerciseIds,
        }),
      },
      undefined,
      devUserId
    );
    return mapPlanFromBackend(dto);
  },

  getWorkoutPlans: async (devUserId?: string, signal?: AbortSignal): Promise<WorkoutPlan[]> => {
    const dtos = await request<BackendPlanDto[]>('/workout-plans', {}, signal, devUserId);
    return dtos.map(mapPlanFromBackend);
  },

  updateWorkoutPlan: async (
    id: string,
    payload: { name?: string; isActive?: boolean },
    devUserId?: string
  ): Promise<WorkoutPlan> => {
    const dto = await request<BackendPlanDto>(
      `/workout-plans/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          name: payload.name,
          is_active: payload.isActive,
        }),
      },
      undefined,
      devUserId
    );
    return mapPlanFromBackend(dto);
  },

  deleteWorkoutPlan: (id: string, devUserId?: string) =>
    request<{ deleted: boolean }>(
      `/workout-plans/${id}`,
      { method: 'DELETE' },
      undefined,
      devUserId
    ),

  reorderSchedule: (planId: string, previousDayIds: string[], dayIds: string[], devUserId: string) =>
    request<{ updated: boolean }>(`/workout-plans/${planId}/schedule`, {
      method: 'PUT', body: JSON.stringify({ previous_day_ids: previousDayIds, day_ids: dayIds }),
    }, undefined, devUserId),

  updateWorkoutDay: async (planId: string, day: WorkoutDay, devUserId?: string) => {
    const dto = await request<BackendPlanDto>(`/workout-plans/${planId}/days/${day.id}`, {
      method: 'PUT', body: JSON.stringify({ exercises: day.exercises.map((ex) => ({
        exercise_slug: ex.exerciseId, sets: ex.sets, rep_range: ex.repRange,
        target_reps: ex.targetReps, rest_seconds: ex.restSeconds,
        intensity_guidance: ex.intensityGuidance, progression_note: ex.progressionNote,
      })) }),
    }, undefined, devUserId);
    return mapPlanFromBackend(dto);
  },

  createSession: (
    payload: { id?: string; startedAt?: string; title: string; planId?: string; dayId?: string },
    devUserId?: string
  ) =>
    request<{ id: string; title: string; status: string; started_at: string }>(
      '/workout-sessions',
      {
        method: 'POST',
        body: JSON.stringify({
          id: payload.id,
          title: payload.title,
          plan_id: payload.planId,
          day_id: payload.dayId,
          started_at: payload.startedAt,
        }),
      },
      undefined,
      devUserId
    ),

  getWorkoutSessions: async (
    devUserId?: string,
    signal?: AbortSignal
  ): Promise<WorkoutSessionRecord[]> => {
    const sessions: WorkoutSessionRecord[] = [];
    for (let offset = 0; ; offset += 100) {
      const dtos = await request<BackendSessionDto[]>(`/workout-sessions?limit=100&offset=${offset}`, {}, signal, devUserId);
      sessions.push(...dtos.map(mapSessionFromBackend));
      if (dtos.length < 100) return sessions;
    }
  },

  addSessionSet: (
    sessionId: string,
    payload: {
      id?: string;
      completedAt?: string;
      durationSeconds?: number;
      exerciseId: string;
      setNumber: number;
      reps: number;
      weightKg: number;
      rpe?: number;
      trackingSource: 'manual' | 'live_pose';
    },
    devUserId?: string
  ) =>
    request<{ id: string; total_volume_kg: number }>(
      `/workout-sessions/${sessionId}/sets`,
      {
        method: 'POST',
        body: JSON.stringify({
          id: payload.id,
          exercise_slug: payload.exerciseId,
          set_number: payload.setNumber,
          duration_seconds: payload.durationSeconds,
          completed_at: payload.completedAt,
          reps: payload.reps,
          weight_kg: payload.weightKg,
          rpe: payload.rpe,
          tracking_source: payload.trackingSource,
        }),
      },
      undefined,
      devUserId
    ),

  abandonSession: (sessionId: string, durationSeconds: number, devUserId?: string) =>
    request<{ id: string; status: string }>(`/workout-sessions/${sessionId}/abandon`,
      { method: 'POST', body: JSON.stringify({ duration_seconds: durationSeconds }) }, undefined, devUserId),

  completeSession: (
    sessionId: string,
    payload: { completedAt?: string; durationSeconds: number; perceivedDifficulty?: string; notes?: string },
    devUserId?: string
  ) =>
    request<{ id: string; status: string; total_volume_kg: number; duration_seconds: number }>(
      `/workout-sessions/${sessionId}/complete`,
      {
        method: 'POST',
        body: JSON.stringify({
          duration_seconds: payload.durationSeconds,
          completed_at: payload.completedAt,
          perceived_difficulty: payload.perceivedDifficulty ?? 'moderate',
          notes: payload.notes ?? '',
        }),
      },
      undefined,
      devUserId
    ),

  savePoseSummary: (
    payload: Omit<PoseSessionSummary, 'createdAt'>,
    devUserId?: string
  ) =>
    request<{ id: string; created_at: string }>(
      '/pose-summaries',
      {
        method: 'POST',
        body: JSON.stringify({
          exercise_slug: payload.exerciseId,
          total_reps: payload.totalReps,
          id: payload.id,
          valid_reps: payload.validReps,
          average_confidence: payload.averageConfidence,
          form_feedback_items: payload.formFeedbackItems,
          duration_seconds: payload.durationSeconds,
        }),
      },
      undefined,
      devUserId
    ),

  getPoseSummaries: async (user?: string): Promise<PoseSessionSummary[]> => {
    const all: PoseSessionSummary[] = [];
    for (let offset = 0; ; offset += 100) {
      const rows = await request<Array<{ id: string; exercise_slug: string; total_reps: number; valid_reps: number;
        average_confidence: number; form_feedback_items: string[]; duration_seconds: number; created_at: string }>>(
        `/pose-summaries?limit=100&offset=${offset}`, {}, undefined, user);
      all.push(...rows.map((r) => ({ id: r.id, exerciseId: r.exercise_slug, totalReps: r.total_reps,
        validReps: r.valid_reps, averageConfidence: r.average_confidence, formFeedbackItems: r.form_feedback_items,
        durationSeconds: r.duration_seconds, createdAt: r.created_at })));
      if (rows.length < 100) return all;
    }
  },

  getBodyMeasurements: async (
    devUserId?: string,
    signal?: AbortSignal
  ): Promise<BodyMeasurement[]> => {
    const dtos = await request<
      Array<{ id: string; weight_kg: number; notes?: string; recorded_at: string }>
    >('/analytics/progress', {}, signal, devUserId);
    return dtos.map((m) => ({
      id: m.id,
      weightKg: m.weight_kg,
      notes: m.notes,
      recordedAt: m.recorded_at,
    }));
  },

  addBodyMeasurement: (weightKg: number, notes = '', devUserId?: string, id?: string) =>
    request<{ id: string; weight_kg: number }>(
      '/analytics/progress',
      {
        method: 'POST',
        body: JSON.stringify({ id, weight_kg: weightKg, notes }),
      },
      undefined,
      devUserId
    ),

  deleteCoachThread: (conversationId: string, user: string) =>
    request<{ deleted: boolean }>(`/coach/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE' }, undefined, user),

  chatWithCoach: async (
    message: string,
    context?: Record<string, unknown>,
    signal?: AbortSignal,
    devUserId?: string,
    conversationId?: string
  ): Promise<{
    conversationId: string;
    reply: string;
    source: 'gemini' | 'deterministic_fallback';
    safetyFlagged: boolean;
    createdAt: string;
  }> => {
    const dto = await request<{
      conversation_id: string;
      reply: string;
      source: 'gemini' | 'deterministic_fallback';
      safety_flagged: boolean;
      created_at: string;
    }>(
      '/coach/chat',
      {
        method: 'POST',
        body: JSON.stringify({ message, context, conversation_id: conversationId }),
      },
      signal,
      devUserId
    );
    return {
      conversationId: dto.conversation_id,
      reply: dto.reply,
      source: dto.source,
      safetyFlagged: dto.safety_flagged,
      createdAt: dto.created_at,
    };
  },

  exportUserData: (devUserId?: string) =>
    request<Record<string, unknown>>('/profile/export', {}, undefined, devUserId),

  deleteUserData: (devUserId?: string) =>
    request<{ deleted: boolean }>('/profile', { method: 'DELETE' }, undefined, devUserId),
};
