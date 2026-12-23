import {readDevice,clearDevice} from '@/lib/deviceData';
import { EXERCISE_MAP } from '@/data/exercises';
import { supabase } from '@/lib/supabase';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  createDemoMeasurements,
  createDemoPlan,
  createDemoProfile,
  createDemoSessions,
} from '@/data/demoData';
import { apiClient, ApiError } from '@/lib/api';
import { WorkoutOutbox, type WorkoutWrite } from '@/lib/workoutOutbox';
import { calculateSessionVolume } from '@/engine/progressAnalytics';
import { generateDeterministicWorkoutPlan } from '@/engine/workoutRecommendation';
import { generateUuid } from '@/lib/utils';
import type {
  AiMessage,
  BodyMeasurement,
  LoggedSet,
  PoseSessionSummary,
  SplitType,
  UserProfile,
  WorkoutDay,
  WorkoutPlan,
  WorkoutSessionRecord,
} from '@/types/fitness';

import {
  finishRest, progressWorkout, restoreWorkout, setsForQueueItem, workoutStep,
  moveToNextExercise, mergeSessions, type ActiveWorkoutState,
} from '@/engine/workoutSession';
export {setsForQueueItem,type ActiveWorkoutState} from '@/engine/workoutSession';

export const workoutOutbox = new WorkoutOutbox();
const appStorageKey = 'fitsim-ai-storage-v1';
let writeRevision = 0;

interface AppState {
  isAuthenticated: boolean;
  isDemoMode: boolean;
  profile: UserProfile | null;
  workoutPlans: WorkoutPlan[];
  sessions: WorkoutSessionRecord[];
  poseSummaries: PoseSessionSummary[];
  bodyMeasurements: BodyMeasurement[];
  coachMessages: AiMessage[];
  coachConversationId?: string;
  activeWorkout: ActiveWorkoutState | null;
  reducedMotionOverride: boolean;
  backendSyncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  backendSyncError?: string;

  loginAccount: (email: string, fullName?: string, userId?: string) => void;
  registerAccount: (email: string, fullName: string, userId?: string) => void;
  hydrateFromBackend: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  completeOnboarding: (profileData: Partial<UserProfile>) => WorkoutPlan;

  generateAndSavePlan: (options?: {
    splitType?: SplitType;
    customName?: string;
    customExerciseIds?: string[];
  }) => WorkoutPlan;
  setActivePlan: (planId: string) => void;
  reorderSchedule: (planId: string, previousDayIds: string[], dayIds: string[]) => boolean;
  updatePlanDay: (planId: string, updatedDay: WorkoutDay) => void;
  deletePlan: (planId: string) => void;

  startWorkoutSession: (day: WorkoutDay, planId?: string) => string;
  startQuickWorkoutSession: (title: string, exerciseIds: string[]) => string;
  logWorkoutSet: (set: Omit<LoggedSet, 'id' | 'completedAt'>, sessionId?: string) => boolean;
  setAutoAdvance: (enabled: boolean) => void;
  advanceAfterRest: () => void;
  replaceActiveExercise: (index: number, newExerciseId: string) => void;
  skipActiveExercise: () => void;
  setActiveExerciseIndex: (index: number) => void;
  togglePauseWorkout: () => void;
  startRestTimer: (seconds: number) => void;
  tickRestTimer: (sessionId?: string, restToken?: string) => number | undefined;
  clearRestTimer: (sessionId?: string, restToken?: string) => void;
  completeActiveWorkout: (
    perceivedDifficulty: WorkoutSessionRecord['perceivedDifficulty'],
    notes?: string
  ) => WorkoutSessionRecord | null;
  discardActiveWorkout: () => void;

  addPoseSummary: (summary: Omit<PoseSessionSummary, 'id' | 'createdAt'>) => void;
  addBodyMeasurement: (weightKg: number, notes?: string) => void;
  addCoachMessage: (msg: Omit<AiMessage, 'id' | 'createdAt'>) => void;
  clearCoachMessages: () => void;
  setReducedMotionOverride: (val: boolean) => void;
  exportAllDataJson: () => string;
  wipeAllUserData: () => void;
}

const DEFAULT_NEW_PROFILE = (email: string, fullName: string): UserProfile => ({
  id: generateUuid(),
  email,
  fullName,
  age: 26,
  heightCm: 175,
  weightKg: 72,
  fitnessGoal: 'general_fitness',
  experienceLevel: 'beginner',
  availableEquipment: ['bodyweight', 'dumbbell'],
  preferredDays: ['Mon', 'Wed', 'Fri'],
  sessionDurationMinutes: 45,
  exercisePreferences: [],
  physicalLimitations: '',
  onboardingCompleted: false,
  isDemoMode: false,
});

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      isDemoMode: false,
      profile: null,
      workoutPlans: [],
      sessions: [],
      poseSummaries: [],
      bodyMeasurements: [],
      coachMessages: [], coachConversationId: undefined,
      activeWorkout: null,
      reducedMotionOverride: false,
      backendSyncStatus: 'idle',

      loginAccount: (email, fullName, userId) => {
        if (!preserveAccount(get())) return;
        const existing = get().profile;
        if (existing && !existing.isDemoMode && existing.email === email && (!userId || existing.id === userId)) {
          set({ isAuthenticated: true, isDemoMode: false });
          void get().hydrateFromBackend();
          return;
        }
        const saved = restoreAccount(email, userId);
        if (saved) {
          set({ coachConversationId: undefined, ...saved, isAuthenticated: true, isDemoMode: false,
            activeWorkout: saved.activeWorkout ? restoreWorkout(saved.activeWorkout) : null });
          void get().hydrateFromBackend();
          return;
        }
        const derivedName = fullName || email.split('@')[0] || 'Athlete';
        const nextProfile = DEFAULT_NEW_PROFILE(email, derivedName);
        if (userId) nextProfile.id = userId;
        set({
          isAuthenticated: true,
          isDemoMode: false,
          profile: nextProfile,
          workoutPlans: [],
          sessions: [],
          poseSummaries: [],
          bodyMeasurements: [],
          coachMessages: [], coachConversationId: undefined,
          activeWorkout: null,
        });
        void get().hydrateFromBackend();
      },

      registerAccount: (email, fullName, userId) => {
        if (!preserveAccount(get())) return;
        const nextProfile = DEFAULT_NEW_PROFILE(email, fullName);
        if (userId) nextProfile.id = userId;
        set({
          isAuthenticated: true,
          isDemoMode: false,
          profile: nextProfile,
          workoutPlans: [],
          sessions: [],
          poseSummaries: [],
          bodyMeasurements: [],
          coachMessages: [], coachConversationId: undefined,
          activeWorkout: null,
        });
        queueSessionWrite(nextProfile.id, { kind: 'profile', sessionId: nextProfile.id, payload: { email, fullName } });
      },

      hydrateFromBackend: async () => {
        const { isAuthenticated, isDemoMode, profile } = get();
        if (!isAuthenticated || isDemoMode || !profile) return;
        set({ backendSyncStatus: 'syncing' });
        try {
          await workoutOutbox.flushForSync(profile.id, () => get().isAuthenticated && !get().isDemoMode && get().profile?.id === profile.id);
          if (!get().isAuthenticated || get().isDemoMode || get().profile?.id !== profile.id) return;
          const revision = writeRevision;
          const [remoteProfile, remotePlans, remoteSessions, remoteMeasurements, remotePose] =
            await Promise.all([
              apiClient.getProfile(profile.id),
              apiClient.getWorkoutPlans(profile.id),
              apiClient.getWorkoutSessions(profile.id),
              apiClient.getBodyMeasurements(profile.id),
              apiClient.getPoseSummaries(profile.id),
            ]);
          if (!get().isAuthenticated || get().isDemoMode || get().profile?.id !== profile.id || revision !== writeRevision) return;
          set((state) => ({
            profile: {
              ...remoteProfile,
              fullName:
                remoteProfile.fullName === 'FitSim Athlete' && state.profile?.fullName
                  ? state.profile.fullName
                  : remoteProfile.fullName,
              email:
                remoteProfile.email.endsWith('@fitsim.local') && state.profile?.email
                  ? state.profile.email
                  : remoteProfile.email,
            },
            workoutPlans: remotePlans.length > 0 ? remotePlans : state.workoutPlans,
            sessions: mergeSessions(state.sessions,remoteSessions,workoutOutbox.conflicts(profile.id)),
            poseSummaries: [...state.poseSummaries.filter((s) => !remotePose.some((r) => r.id === s.id)), ...remotePose],
            bodyMeasurements:
              [...state.bodyMeasurements.filter((m) => !remoteMeasurements.some((r) => r.id === m.id)), ...remoteMeasurements],
            backendSyncStatus: 'synced', backendSyncError: undefined,
          }));
        } catch (error) {
          if (get().isAuthenticated && get().profile?.id === profile.id && !get().isDemoMode) {
            set({ backendSyncStatus: 'offline', backendSyncError: describeSyncError(error) });
          }
        }
      },

      enterDemoMode: () => {
        if (!preserveAccount(get())) return;
        const demoProfile = createDemoProfile();
        const demoPlan = createDemoPlan(demoProfile);
        const demoSessions = createDemoSessions();
        const demoMeasurements = createDemoMeasurements();
        set({
          activeWorkout: null,
          isAuthenticated: true,
          isDemoMode: true,
          profile: demoProfile,
          workoutPlans: [demoPlan],
          sessions: demoSessions,
          bodyMeasurements: demoMeasurements,
          poseSummaries: [
            {
              id: 'demo-pose-1',
              exerciseId: 'barbell-squat',
              totalReps: 24,
              validReps: 22,
              averageConfidence: 0.91,
              formFeedbackItems: ['Solid squat depth and controlled lockout.'],
              durationSeconds: 320,
              createdAt: new Date().toISOString(),
            },
          ],
          coachConversationId: undefined,
          coachMessages: [
            {
              id: 'demo-coach-welcome',
              role: 'assistant',
              content:
                'Welcome to FitSim AI Demo Mode! All charts and history below show clearly labeled sample workout data. Ask me about exercise mechanics, alternatives, or your sample Upper/Lower plan.',
              createdAt: new Date().toISOString(),
              source: 'deterministic_fallback',
            },
          ],
        });
      },

      logout: () => {
        if (!preserveAccount(get())) return;
        localStorage.removeItem('fitsim_access_token');
        if (supabase) void supabase.auth.signOut({ scope: 'local' });
        set({
          isAuthenticated: false,
          isDemoMode: false,
        });
      },

      updateProfile: (updates) => {
        const current = get().profile;
        if (!current) return;
        const nextProfile = { ...current, ...updates };
        set({ profile: nextProfile });
        if (!get().isDemoMode) {
          queueSessionWrite(current.id, { kind: 'profile', sessionId: current.id, payload: updates });
        }
      },

      completeOnboarding: (profileData) => {
        const current = get().profile ?? DEFAULT_NEW_PROFILE('athlete@fitsim.ai', 'Athlete');
        const nextProfile: UserProfile = {
          ...current,
          ...profileData,
          onboardingCompleted: true,
        };
        const initialPlan = generateDeterministicWorkoutPlan({
          profile: nextProfile,
          recentSessions: get().sessions,
        });
        const measurements =
          get().bodyMeasurements.length === 0 && nextProfile.weightKg > 0
            ? [
                {
                  id: generateUuid(),
                  recordedAt: new Date().toISOString(),
                  weightKg: nextProfile.weightKg,
                  notes: 'Initial onboarding weight',
                },
              ]
            : get().bodyMeasurements;

        set({
          profile: nextProfile,
          workoutPlans: [initialPlan, ...get().workoutPlans.map((p) => ({ ...p, isActive: false }))],
          bodyMeasurements: measurements,
        });

        if (!get().isDemoMode) {
          queueSessionWrite(nextProfile.id, { kind: 'profile', sessionId: nextProfile.id, payload: nextProfile });
          queueSessionWrite(nextProfile.id, { kind: 'plan', sessionId: initialPlan.id,
            payload: { id: initialPlan.id, dayIds: initialPlan.days.map((d) => d.id) } });
          if (measurements.length === 1 && measurements[0].notes === 'Initial onboarding weight') {
            const initial = measurements[0];
            queueSessionWrite(nextProfile.id, { kind: 'measurement', sessionId: initial.id,
              payload: { id: initial.id, weightKg: initial.weightKg, notes: initial.notes ?? '' } });
          }
        }
        return initialPlan;
      },

      generateAndSavePlan: (options) => {
        const profile = get().profile ?? createDemoProfile();
        const plan = generateDeterministicWorkoutPlan({
          profile,
          splitType: options?.splitType,
          customName: options?.customName,
          customExerciseIds: options?.customExerciseIds,
          recentSessions: get().sessions,
        });
        set((state) => ({
          workoutPlans: [
            plan,
            ...state.workoutPlans.map((p) => ({ ...p, isActive: false })),
          ],
        }));
        if (!get().isDemoMode && get().profile) {
          queueSessionWrite(profile.id, { kind: 'plan', sessionId: plan.id,
            payload: { ...options, id: plan.id, dayIds: plan.days.map((d) => d.id) } });
        }
        return plan;
      },

      setActivePlan: (planId) => {
        if (!get().workoutPlans.some((plan) => plan.id === planId)) return;
        set((state) => ({
          workoutPlans: state.workoutPlans.map((p) => ({
            ...p,
            isActive: p.id === planId,
          })),
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'activate-plan', sessionId: planId, payload: { planId } });
        }
      },

      reorderSchedule: (planId, previousDayIds, dayIds) => {
        const { profile, workoutPlans, isDemoMode, isAuthenticated } = get();
        const plan = workoutPlans.find(p => p.id === planId && p.isActive);
        if (!profile || !isAuthenticated || !plan || plan.days.length !== 7 || dayIds.length !== 7 ||
            new Set(dayIds).size !== 7 || previousDayIds.length !== 7 ||
            plan.days.some((day, index) => day.id !== previousDayIds[index] || !dayIds.includes(day.id))) return false;
        const days = dayIds.map((id, index) => ({
          ...plan.days.find(day => day.id === id)!, dayIndex: index, dayName: plan.days[index].dayName,
        }));
        set({ workoutPlans: workoutPlans.map(p => p.id === planId ? { ...plan, days } : p) });
        if (!isDemoMode) queueSessionWrite(profile.id, { kind: 'schedule', sessionId: planId, payload: { previousDayIds, dayIds } });
        return true;
      },

      updatePlanDay: (planId, updatedDay) => {
        set((state) => ({
          workoutPlans: state.workoutPlans.map((p) =>
            p.id === planId
              ? {
                  ...p,
                  days: p.days.map((d) => (d.id === updatedDay.id ? updatedDay : d)),
                }
              : p
          ),
        }));
        const user = get().profile?.id;
        if (user && !get().isDemoMode) {
          queueSessionWrite(user, { kind: 'day', sessionId: updatedDay.id, payload: { planId, day: updatedDay } });
        }
      },

      deletePlan: (planId) => {
        if (!get().workoutPlans.some((plan) => plan.id === planId)) return;
        set((state) => {
          const remaining = state.workoutPlans.filter((p) => p.id !== planId);
          if (remaining.length > 0 && !remaining.some((p) => p.isActive)) {
            remaining[0] = { ...remaining[0], isActive: true };
          }
          return { workoutPlans: remaining };
        });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'delete-plan', sessionId: planId, payload: { planId } });
          const nextActive = get().workoutPlans.find((plan) => plan.isActive);
          if (nextActive) queueSessionWrite(profileId, { kind: 'activate-plan', sessionId: nextActive.id, payload: { planId: nextActive.id } });
        }
      },

      startWorkoutSession: (day, planId) => {
        // Every entry point resumes unfinished work; only an explicit discard can abandon it.
        const existing = get().activeWorkout;
        if (existing) return existing.sessionId;
        const sessionId = generateUuid();
        set({
          activeWorkout: {
            sessionId,
            planId,
            dayId: planId ? day.id : undefined,
            title: day.title,
            exerciseQueue: day.exercises.map((ex) => ({
              exerciseId: ex.exerciseId,
              targetSets: ex.sets,
              targetReps: ex.targetReps,
              restSeconds: ex.restSeconds,
            })),
            currentExerciseIndex: 0,
            startedAtMs: Date.now(),
            elapsedPausedSeconds: 0,
            isPaused: false,
            restRemainingSeconds: 0,
            restRunning: false,
            loggedSets: [],
            autoAdvance: true,
          },
        });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'create', sessionId, payload: { startedAt: new Date(get().activeWorkout!.startedAtMs).toISOString(), id: sessionId, title: day.title, planId, dayId: planId ? day.id : undefined } });
        }
        return sessionId;
      },

      startQuickWorkoutSession: (title, exerciseIds) => {
        const existing = get().activeWorkout;
        if (existing) return existing.sessionId;
        const sessionId = generateUuid();
        set({
          activeWorkout: {
            sessionId,
            title,
            exerciseQueue: exerciseIds.map((id) => ({
              exerciseId: id,
              targetSets: 3,
              targetReps: EXERCISE_MAP[id]?.movementPattern === 'core_stability' ? 40 : 10,
              restSeconds: 75,
            })),
            currentExerciseIndex: 0,
            startedAtMs: Date.now(),
            elapsedPausedSeconds: 0,
            isPaused: false,
            restRemainingSeconds: 0,
            restRunning: false,
            loggedSets: [],
            autoAdvance: true,
          },
        });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'create', sessionId, payload: { startedAt: new Date(get().activeWorkout!.startedAtMs).toISOString(), id: sessionId, title } });
        }
        return sessionId;
      },

      logWorkoutSet: (newSet, sessionId) => {
        const active = latestWorkout();
        if (!active || active.isPaused || active.restRunning || active.pendingAdvance || active.summaryReady) return false;
        if ((sessionId !== undefined && active.sessionId !== sessionId) ||
            (newSet.queueIndex !== undefined && newSet.queueIndex !== active.currentExerciseIndex)) return false;
        const item = active.exerciseQueue[active.currentExerciseIndex];
        if (!item || newSet.exerciseId !== item.exerciseId) return false;
        const step = workoutStep(active);
        if (step.complete || newSet.setNumber !== step.setNumber) return false;
        const timed = EXERCISE_MAP[item.exerciseId]?.movementPattern === 'core_stability';
        if ((newSet.rpe!==undefined&&(!Number.isFinite(newSet.rpe)||newSet.rpe<1||newSet.rpe>10)) || !Number.isFinite(newSet.weightKg) || newSet.weightKg < 0 || newSet.weightKg > 1000 ||
          (timed ? !Number.isInteger(newSet.durationSeconds) || newSet.durationSeconds! < 1 || newSet.durationSeconds! > 3600 || newSet.reps !== 0
            : !Number.isInteger(newSet.reps) || newSet.reps < 1 || newSet.reps > 500 || newSet.durationSeconds !== undefined)) return false;
        const logged: LoggedSet = { ...newSet, queueIndex: active.currentExerciseIndex, id: generateUuid(), completedAt: new Date().toISOString() };
        const seconds = Number.isFinite(item.restSeconds) ? Math.max(0, item.restSeconds) : 0;
        set({ activeWorkout: { ...active, loggedSets: [...active.loggedSets, logged], pendingAdvance: true,
          restRemainingSeconds: seconds, restRunning: true, restEndsAtMs: Date.now() + seconds * 1000, restToken: logged.id } });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'set', sessionId: active.sessionId, payload: logged });
        }
        return true;
      },

      replaceActiveExercise: (index, newExerciseId) => {
        const active = latestWorkout();
        if (!active || active.isPaused || active.pendingAdvance || active.restRunning || active.summaryReady || !EXERCISE_MAP[newExerciseId] || !active.exerciseQueue[index]) return;
        const queue = [...active.exerciseQueue];
        queue[index] = { ...queue[index], exerciseId: newExerciseId,
          targetReps: EXERCISE_MAP[newExerciseId].movementPattern === 'core_stability' ? 40 : 10 };
        set({ activeWorkout: { ...active, exerciseQueue: queue, pendingAdvance: false, summaryReady: false, reviewingCompleted: false,
          restRunning: false, restRemainingSeconds: 0, restEndsAtMs: undefined, restToken: undefined } });
      },

      skipActiveExercise: () => {
        const active = latestWorkout();
        if (!active || active.isPaused || active.summaryReady) return;
        set({ activeWorkout: moveToNextExercise(active) });
      },

      setActiveExerciseIndex: (index) => {
        const active = latestWorkout();
        if (!active || active.isPaused || !Number.isInteger(index) || !active.exerciseQueue[index]) return;
        // Reselecting the highlighted pill must not cancel its in-flight rest.
        if (index === active.currentExerciseIndex && !active.summaryReady) return;
        set({ activeWorkout: { ...active, currentExerciseIndex: index, summaryReady: false, pendingAdvance: false,
          reviewingCompleted: setsForQueueItem(active, index).length >= active.exerciseQueue[index].targetSets,
          restRunning: false, restRemainingSeconds: 0, restEndsAtMs: undefined, restToken: undefined } });
      },

      togglePauseWorkout: () => {
        const active = latestWorkout();
        if (!active) return;
        const now = Date.now();
        const paused = !active.isPaused;
        const remaining = active.restEndsAtMs !== undefined && !active.isPaused
          ? Math.max(0, Math.ceil((active.restEndsAtMs - now) / 1000)) : active.restRemainingSeconds;
        set({ activeWorkout: { ...active, isPaused: paused, pausedAtMs: paused ? now : undefined,
          elapsedPausedSeconds: active.elapsedPausedSeconds + (!paused && active.pausedAtMs ? (now - active.pausedAtMs) / 1000 : 0),
          restRemainingSeconds: remaining, restRunning: !paused && !!active.pendingAdvance,
          restEndsAtMs: !paused && active.pendingAdvance ? now + remaining * 1000 : undefined } });
      },

      setAutoAdvance: (enabled) => {
        const active = latestWorkout();
        if (!active) return;
        const updated = { ...active, autoAdvance: enabled };
        const ready = !active.restRunning || (active.restEndsAtMs ?? Infinity) <= Date.now();
        set({ activeWorkout: enabled && active.pendingAdvance && !active.isPaused && ready
          ? finishRest(updated) : updated });
      },

      startRestTimer: (seconds) => {
        const active = latestWorkout();
        if (!active || active.isPaused || active.summaryReady || active.pendingAdvance || !Number.isFinite(seconds)) return;
        set({ activeWorkout: { ...active, restRemainingSeconds: Math.max(0, seconds), restRunning: true,
          restEndsAtMs: Date.now() + Math.max(0, seconds) * 1000, restToken: generateUuid() } });
      },

      tickRestTimer: (sessionId, restToken) => {
        const active = latestWorkout();
        if (!active || active.isPaused || !active.restRunning || (sessionId && active.sessionId !== sessionId) ||
          (restToken && active.restToken !== restToken)) return;
        // Absolute deadlines survive refresh, background throttling and repeated callbacks.
        const now = Date.now();
        const deadline = active.restEndsAtMs ?? now + active.restRemainingSeconds * 1000;
        const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
        if (remaining === 0) {
          set({ activeWorkout: finishRest(active) });
          return;
        }
        if (remaining !== active.restRemainingSeconds || active.restEndsAtMs !== deadline) {
          set({ activeWorkout: { ...active, restEndsAtMs: deadline, restRemainingSeconds: remaining } });
        }
        return deadline - (remaining - 1) * 1000;
      },

      clearRestTimer: (sessionId, restToken) => {
        const active = latestWorkout();
        if (!active || active.isPaused || !active.restRunning || (sessionId && active.sessionId !== sessionId) ||
          (restToken && active.restToken !== restToken)) return;
        set({ activeWorkout: finishRest(active) });
      },

      advanceAfterRest: () => {
        const active = latestWorkout();
        if (!active || active.isPaused || active.restRunning || !active.pendingAdvance) return;
        set({ activeWorkout: progressWorkout(active) });
      },

      completeActiveWorkout: (perceivedDifficulty, notes) => {
        const active = latestWorkout();
        if (!active) return null;
        const durationSeconds = Math.max(
          0,
          Math.round(((active.pausedAtMs ?? Date.now()) - active.startedAtMs) / 1000 - active.elapsedPausedSeconds)
        );
        const completed: WorkoutSessionRecord = {
          id: active.sessionId,
          planId: active.planId,
          dayId: active.dayId,
          title: active.title,
          startedAt: new Date(active.startedAtMs).toISOString(),
          completedAt: new Date().toISOString(),
          durationSeconds,
          status: 'completed',
          perceivedDifficulty,
          notes,
          sets: active.loggedSets,
          totalVolumeKg: calculateSessionVolume({ sets: active.loggedSets }),
          isDemoSample: get().isDemoMode,
        };
        set((state) => ({
          // A refresh can hydrate an in-progress snapshot for this same session.
          // Finalize that record instead of retaining two copies of its sets.
          sessions: [completed, ...state.sessions.filter((session) => session.id !== completed.id)],
          activeWorkout: null,
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'complete', sessionId: active.sessionId, payload: { completedAt: completed.completedAt, durationSeconds, perceivedDifficulty, notes } });
        }
        return completed;
      },

      discardActiveWorkout: () => {
        const active = latestWorkout();
        if (!active) return;
        const abandoned: WorkoutSessionRecord = { id: active.sessionId, planId: active.planId, dayId: active.dayId,
          title: active.title, startedAt: new Date(active.startedAtMs).toISOString(), status: 'abandoned',
          durationSeconds: Math.max(0, Math.round(((active.pausedAtMs ?? Date.now()) - active.startedAtMs) / 1000 - active.elapsedPausedSeconds)),
          sets: active.loggedSets, totalVolumeKg: calculateSessionVolume({ sets: active.loggedSets }), isDemoSample: get().isDemoMode };
        set((state) => ({
          activeWorkout: null,
          sessions: [abandoned, ...state.sessions.filter((session) => session.id !== abandoned.id)],
        }));
        const user = get().profile?.id;
        if (user && !get().isDemoMode) queueSessionWrite(user, { kind: 'abandon', sessionId: active.sessionId, payload: { durationSeconds: abandoned.durationSeconds } });
      },

      addPoseSummary: (summary) => {
        const id = generateUuid();
        set((state) => ({
          poseSummaries: [
            {
              ...summary,
              id,
              createdAt: new Date().toISOString(),
            },
            ...state.poseSummaries,
          ],
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'pose', sessionId: id, payload: { ...summary, id } });
        }
      },

      addBodyMeasurement: (weightKg, notes) => {
        const id = generateUuid();
        set((state) => ({
          bodyMeasurements: [
            ...state.bodyMeasurements,
            {
              id,
              recordedAt: new Date().toISOString(),
              weightKg,
              notes,
            },
          ],
          profile: state.profile ? { ...state.profile, weightKg } : null,
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          queueSessionWrite(profileId, { kind: 'measurement', sessionId: id, payload: { id, weightKg, notes: notes ?? '' } });
        }
      },

      addCoachMessage: (msg) => {
        set((state) => ({
          coachMessages: [
            ...state.coachMessages,
            {
              ...msg,
              id: generateUuid(),
              createdAt: new Date().toISOString(),
            },
          ],
        }));
      },

      clearCoachMessages: () => {
        const { profile, isDemoMode } = get();
        // The account-switch backup can outlive the current browser session.
        if (profile && !isDemoMode) {
          const key = 'fitsim-account-v1:' + profile.id;
          const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
          if (saved?.profile?.id === profile.id) {
            localStorage.setItem(key, JSON.stringify({ ...saved, coachMessages: [], coachConversationId: undefined }));
          }
        }
        set({ coachMessages: [], coachConversationId: undefined });
      },

      setReducedMotionOverride: (val) => set({ reducedMotionOverride: val }),

      exportAllDataJson: () => {
        const state = get();
        return JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            profile: state.profile,
            workoutPlans: state.workoutPlans,
            sessions: state.sessions,
            poseSummaries: state.poseSummaries,
            bodyMeasurements: state.bodyMeasurements,
            deviceData:state.profile ? readDevice(state.profile.id) : undefined,
            archivedConflicts: state.profile && !state.isDemoMode ? workoutOutbox.conflicts(state.profile.id) : [],
            pendingSync: state.profile && !state.isDemoMode ? workoutOutbox.read(state.profile.id) : [],
          },
          null,
          2
        );
      },

      wipeAllUserData: () => {
        const profileId = get().profile?.id;
        // This control is explicitly labelled local data; never delete server data.
        if (profileId) {workoutOutbox.clear(profileId);clearDevice(profileId);}
        if (profileId && !get().isDemoMode) {
          localStorage.removeItem(`fitsim-account-v1:${profileId}`);
          localStorage.removeItem(`fitsim-account-email-v1:${get().profile?.email.toLowerCase()}`);
        }
        localStorage.removeItem('fitsim_access_token');
        if (supabase) void supabase.auth.signOut({ scope: 'local' });
        set({
          isAuthenticated: false,
          isDemoMode: false,
          profile: null,
          workoutPlans: [],
          sessions: [],
          poseSummaries: [],
          bodyMeasurements: [],
          coachMessages: [], coachConversationId: undefined,
          activeWorkout: null,
          backendSyncStatus: 'idle',
        });
      },
    }),
    {
      name: appStorageKey,
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AppState>;
        const active = saved.activeWorkout;
        if (!active) return { ...current, ...saved };
        return { ...current, ...saved, activeWorkout: restoreWorkout(active) };
      },
    }
  )
);

type AccountSnapshot = Pick<AppState, 'profile' | 'workoutPlans' | 'sessions' | 'poseSummaries' |
  'bodyMeasurements' | 'coachMessages' | 'coachConversationId' | 'activeWorkout'>;

// Zustand persists the whole snapshot. A second tab's countdown must never write
// an older set list back over a skip, pause, completion or new set in this tab.
// Read the latest value, not event.newValue (several events may have queued
// while the tab was suspended). Rehydration from localStorage is synchronous
// and does not echo a write back to the originating tab.
function latestWorkout(): ActiveWorkoutState | null {
  const state = useAppStore.getState();
  const current = state.activeWorkout;
  if (!current || !state.profile || !state.isAuthenticated) return current;
  let saved: AccountSnapshot & { isAuthenticated: boolean; isDemoMode: boolean };
  try {
    const raw = localStorage.getItem(appStorageKey);
    if (!raw) return null;
    saved = JSON.parse(raw).state;
  } catch {
    return current; // A storage outage must not disable the in-memory workout.
  }
  if (!saved?.isAuthenticated || saved.profile?.id !== state.profile.id || saved.isDemoMode !== state.isDemoMode)
    return null;
  const other = saved.activeWorkout;
  if (other?.sessionId !== current.sessionId) {
    if (saved.sessions.some(s => s.id === current.sessionId && (s.status === 'completed' || s.status === 'abandoned')))
      void useAppStore.persist.rehydrate();
    return null;
  } else {
    if (other.loggedSets.length < current.loggedSets.length) return current;
    // The displayed seconds are derived from the deadline, not a new transition.
    if (JSON.stringify({ ...other, restRemainingSeconds: 0 }) ===
        JSON.stringify({ ...current, restRemainingSeconds: 0 })) return current;
  }
  void useAppStore.persist.rehydrate();
  return useAppStore.getState().activeWorkout;
}

export function observeWorkoutStorage() {
  const sync = (event: StorageEvent) => {
    if (event.key === appStorageKey) latestWorkout();
  };
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
}

function preserveAccount(state: AppState): boolean {
  if (!state.profile || state.isDemoMode || state.profile.isDemoMode) return true;
  const { profile, workoutPlans, sessions, poseSummaries, bodyMeasurements, coachMessages, coachConversationId, activeWorkout } = state;
  try {
    localStorage.setItem(`fitsim-account-v1:${profile.id}`, JSON.stringify({ profile, workoutPlans, sessions,
      poseSummaries, bodyMeasurements, coachMessages, coachConversationId, activeWorkout }));
    localStorage.setItem(`fitsim-account-email-v1:${profile.email.toLowerCase()}`, profile.id);
    return true;
  } catch {
    // Do not replace the only copy of an account when browser storage is full.
    useAppStore.setState({ backendSyncStatus: 'offline' });
    return false;
  }
}

function restoreAccount(email: string, userId?: string): AccountSnapshot | null {
  try {
    const id = userId ?? localStorage.getItem(`fitsim-account-email-v1:${email.toLowerCase()}`);
    if (!id) return null;
    const snapshot = JSON.parse(localStorage.getItem(`fitsim-account-v1:${id}`) ?? 'null') as AccountSnapshot | null;
    if (!snapshot || snapshot.profile?.id !== id || snapshot.profile?.email.toLowerCase() !== email.toLowerCase()) return null;
    return snapshot;
  } catch { return null; }
}

export function queueSessionWrite(user: string, write: WorkoutWrite) {
  const current = () => {
    const state = useAppStore.getState();
    return state.isAuthenticated && !state.isDemoMode && state.profile?.id === user;
  };
  try {
    writeRevision += 1;
    workoutOutbox.add(user, write);
    if (current()) useAppStore.setState({ backendSyncStatus: 'syncing' });
    void workoutOutbox.flush(user, current).then(() => {
      if (!current()) return;
      useAppStore.setState({ backendSyncStatus: 'synced', backendSyncError: undefined });
      if (write.kind === 'plan') void useAppStore.getState().hydrateFromBackend();
    }).catch((error) => {
      if (current()) useAppStore.setState({ backendSyncStatus: 'offline', backendSyncError: describeSyncError(error) });
    });
  } catch {
    if (current()) useAppStore.setState({ backendSyncStatus: 'offline' });
  }
}
function describeSyncError(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) return 'The linked server record no longer exists. Review or archive the change in Settings.';
  if (error instanceof ApiError && error.status === 409) return 'Sync conflict: local changes are retained. Review your account details or export your data before resolving the conflict.';
  if (error instanceof ApiError && error.status === 401) return 'Sign in again to resume sync. Local changes are retained.';
  if (error instanceof ApiError && error.status === 422) return 'Some saved values were rejected by the server. Local changes are retained for review.';
  return 'Sync unavailable. Changes remain on this device; retry when the API is available.';
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void useAppStore.getState().hydrateFromBackend(); });
}
