import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  createDemoMeasurements,
  createDemoPlan,
  createDemoProfile,
  createDemoSessions,
} from '@/data/demoData';
import { apiClient } from '@/lib/api';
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

export interface ActiveWorkoutState {
  sessionId: string;
  planId?: string;
  dayId?: string;
  title: string;
  exerciseQueue: Array<{
    exerciseId: string;
    targetSets: number;
    targetReps: number;
    restSeconds: number;
  }>;
  currentExerciseIndex: number;
  startedAtMs: number;
  elapsedPausedSeconds: number;
  isPaused: boolean;
  restRemainingSeconds: number;
  restRunning: boolean;
  loggedSets: LoggedSet[];
}

interface AppState {
  isAuthenticated: boolean;
  isDemoMode: boolean;
  profile: UserProfile | null;
  workoutPlans: WorkoutPlan[];
  sessions: WorkoutSessionRecord[];
  poseSummaries: PoseSessionSummary[];
  bodyMeasurements: BodyMeasurement[];
  coachMessages: AiMessage[];
  activeWorkout: ActiveWorkoutState | null;
  reducedMotionOverride: boolean;
  backendSyncStatus: 'idle' | 'syncing' | 'synced' | 'offline';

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
  updatePlanDay: (planId: string, updatedDay: WorkoutDay) => void;
  deletePlan: (planId: string) => void;

  startWorkoutSession: (day: WorkoutDay, planId?: string) => string;
  startQuickWorkoutSession: (title: string, exerciseIds: string[]) => string;
  logWorkoutSet: (set: Omit<LoggedSet, 'id' | 'completedAt'>) => void;
  replaceActiveExercise: (index: number, newExerciseId: string) => void;
  skipActiveExercise: () => void;
  setActiveExerciseIndex: (index: number) => void;
  togglePauseWorkout: () => void;
  startRestTimer: (seconds: number) => void;
  tickRestTimer: () => void;
  clearRestTimer: () => void;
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
      coachMessages: [],
      activeWorkout: null,
      reducedMotionOverride: false,
      backendSyncStatus: 'idle',

      loginAccount: (email, fullName, userId) => {
        const existing = get().profile;
        if (existing && !existing.isDemoMode && existing.email === email) {
          set({ isAuthenticated: true, isDemoMode: false });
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
          activeWorkout: null,
        });
        void get().hydrateFromBackend();
      },

      registerAccount: (email, fullName, userId) => {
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
          coachMessages: [],
          activeWorkout: null,
        });
        void apiClient
          .updateProfile({ email, fullName }, nextProfile.id)
          .then(() => set({ backendSyncStatus: 'synced' }))
          .catch(() => set({ backendSyncStatus: 'offline' }));
      },

      hydrateFromBackend: async () => {
        const { isAuthenticated, isDemoMode, profile } = get();
        if (!isAuthenticated || isDemoMode || !profile) return;
        set({ backendSyncStatus: 'syncing' });
        try {
          const [remoteProfile, remotePlans, remoteSessions, remoteMeasurements] =
            await Promise.all([
              apiClient.getProfile(profile.id),
              apiClient.getWorkoutPlans(profile.id),
              apiClient.getWorkoutSessions(profile.id),
              apiClient.getBodyMeasurements(profile.id),
            ]);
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
            sessions: remoteSessions.length > 0 ? remoteSessions : state.sessions,
            bodyMeasurements:
              remoteMeasurements.length > 0 ? remoteMeasurements : state.bodyMeasurements,
            backendSyncStatus: 'synced',
          }));
        } catch {
          set({ backendSyncStatus: 'offline' });
        }
      },

      enterDemoMode: () => {
        const demoProfile = createDemoProfile();
        const demoPlan = createDemoPlan(demoProfile);
        const demoSessions = createDemoSessions();
        const demoMeasurements = createDemoMeasurements();
        set({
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
        localStorage.removeItem('fitsim_access_token');
        set({
          isAuthenticated: false,
          isDemoMode: false,
          activeWorkout: null,
        });
      },

      updateProfile: (updates) => {
        const current = get().profile;
        if (!current) return;
        const nextProfile = { ...current, ...updates };
        set({ profile: nextProfile });
        if (!get().isDemoMode) {
          void apiClient
            .updateProfile(updates, current.id)
            .then(() => set({ backendSyncStatus: 'synced' }))
            .catch(() => set({ backendSyncStatus: 'offline' }));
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
          void apiClient
            .updateProfile(nextProfile, nextProfile.id)
            .then(() => apiClient.generateWorkoutPlan({}, nextProfile.id))
            .then((remotePlan) => {
              set((state) => ({
                workoutPlans: [
                  remotePlan,
                  ...state.workoutPlans.filter((p) => p.id !== initialPlan.id),
                ],
                backendSyncStatus: 'synced',
              }));
            })
            .catch(() => set({ backendSyncStatus: 'offline' }));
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
          void apiClient
            .generateWorkoutPlan(options ?? {}, profile.id)
            .then((remotePlan) => {
              set((state) => ({
                workoutPlans: [
                  remotePlan,
                  ...state.workoutPlans.filter((p) => p.id !== plan.id),
                ],
                backendSyncStatus: 'synced',
              }));
            })
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
        return plan;
      },

      setActivePlan: (planId) => {
        set((state) => ({
          workoutPlans: state.workoutPlans.map((p) => ({
            ...p,
            isActive: p.id === planId,
          })),
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .updateWorkoutPlan(planId, { isActive: true }, profileId)
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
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
      },

      deletePlan: (planId) => {
        set((state) => {
          const remaining = state.workoutPlans.filter((p) => p.id !== planId);
          if (remaining.length > 0 && !remaining.some((p) => p.isActive)) {
            remaining[0] = { ...remaining[0], isActive: true };
          }
          return { workoutPlans: remaining };
        });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .deleteWorkoutPlan(planId, profileId)
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
      },

      startWorkoutSession: (day, planId) => {
        const sessionId = generateUuid();
        set({
          activeWorkout: {
            sessionId,
            planId,
            dayId: day.id,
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
          },
        });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .createSession({ title: day.title, planId, dayId: day.id }, profileId)
            .then((remote) => {
              set((state) =>
                state.activeWorkout?.sessionId === sessionId
                  ? { activeWorkout: { ...state.activeWorkout, sessionId: remote.id } }
                  : state
              );
            })
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
        return sessionId;
      },

      startQuickWorkoutSession: (title, exerciseIds) => {
        const sessionId = generateUuid();
        set({
          activeWorkout: {
            sessionId,
            title,
            exerciseQueue: exerciseIds.map((id) => ({
              exerciseId: id,
              targetSets: 3,
              targetReps: 10,
              restSeconds: 75,
            })),
            currentExerciseIndex: 0,
            startedAtMs: Date.now(),
            elapsedPausedSeconds: 0,
            isPaused: false,
            restRemainingSeconds: 0,
            restRunning: false,
            loggedSets: [],
          },
        });
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .createSession({ title }, profileId)
            .then((remote) => {
              set((state) =>
                state.activeWorkout?.sessionId === sessionId
                  ? { activeWorkout: { ...state.activeWorkout, sessionId: remote.id } }
                  : state
              );
            })
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
        return sessionId;
      },

      logWorkoutSet: (newSet) => {
        const activeSessionId = get().activeWorkout?.sessionId;
        const profileId = get().profile?.id;
        set((state) => {
          if (!state.activeWorkout) return state;
          const logged: LoggedSet = {
            ...newSet,
            id: generateUuid(),
            completedAt: new Date().toISOString(),
          };
          const currentItem =
            state.activeWorkout.exerciseQueue[state.activeWorkout.currentExerciseIndex];
          return {
            activeWorkout: {
              ...state.activeWorkout,
              loggedSets: [...state.activeWorkout.loggedSets, logged],
              restRemainingSeconds: currentItem?.restSeconds ?? 60,
              restRunning: true,
            },
          };
        });
        if (!get().isDemoMode && profileId && activeSessionId) {
          void apiClient
            .addSessionSet(activeSessionId, newSet, profileId)
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
      },

      replaceActiveExercise: (index, newExerciseId) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          const queue = [...state.activeWorkout.exerciseQueue];
          if (!queue[index]) return state;
          queue[index] = { ...queue[index], exerciseId: newExerciseId };
          return {
            activeWorkout: { ...state.activeWorkout, exerciseQueue: queue },
          };
        });
      },

      skipActiveExercise: () => {
        set((state) => {
          if (!state.activeWorkout) return state;
          const nextIdx = Math.min(
            state.activeWorkout.exerciseQueue.length - 1,
            state.activeWorkout.currentExerciseIndex + 1
          );
          return {
            activeWorkout: {
              ...state.activeWorkout,
              currentExerciseIndex: nextIdx,
              restRunning: false,
              restRemainingSeconds: 0,
            },
          };
        });
      },

      setActiveExerciseIndex: (index) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          const clamped = Math.max(
            0,
            Math.min(state.activeWorkout.exerciseQueue.length - 1, index)
          );
          return {
            activeWorkout: { ...state.activeWorkout, currentExerciseIndex: clamped },
          };
        });
      },

      togglePauseWorkout: () => {
        set((state) => {
          if (!state.activeWorkout) return state;
          const nowPaused = !state.activeWorkout.isPaused;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              isPaused: nowPaused,
              restRunning: nowPaused ? false : state.activeWorkout.restRunning,
            },
          };
        });
      },

      startRestTimer: (seconds) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              restRemainingSeconds: Math.max(0, seconds),
              restRunning: seconds > 0,
            },
          };
        });
      },

      tickRestTimer: () => {
        set((state) => {
          if (!state.activeWorkout || !state.activeWorkout.restRunning) return state;
          const next = Math.max(0, state.activeWorkout.restRemainingSeconds - 1);
          return {
            activeWorkout: {
              ...state.activeWorkout,
              restRemainingSeconds: next,
              restRunning: next > 0,
            },
          };
        });
      },

      clearRestTimer: () => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              restRemainingSeconds: 0,
              restRunning: false,
            },
          };
        });
      },

      completeActiveWorkout: (perceivedDifficulty, notes) => {
        const active = get().activeWorkout;
        if (!active) return null;
        const durationSeconds = Math.max(
          60,
          Math.round((Date.now() - active.startedAtMs) / 1000)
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
          sessions: [completed, ...state.sessions],
          activeWorkout: null,
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .completeSession(
              active.sessionId,
              { durationSeconds, perceivedDifficulty, notes },
              profileId
            )
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
        return completed;
      },

      discardActiveWorkout: () => set({ activeWorkout: null }),

      addPoseSummary: (summary) => {
        set((state) => ({
          poseSummaries: [
            {
              ...summary,
              id: generateUuid(),
              createdAt: new Date().toISOString(),
            },
            ...state.poseSummaries,
          ],
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .savePoseSummary(summary, profileId)
            .catch(() => set({ backendSyncStatus: 'offline' }));
        }
      },

      addBodyMeasurement: (weightKg, notes) => {
        set((state) => ({
          bodyMeasurements: [
            ...state.bodyMeasurements,
            {
              id: generateUuid(),
              recordedAt: new Date().toISOString(),
              weightKg,
              notes,
            },
          ],
          profile: state.profile ? { ...state.profile, weightKg } : null,
        }));
        const profileId = get().profile?.id;
        if (!get().isDemoMode && profileId) {
          void apiClient
            .addBodyMeasurement(weightKg, notes ?? '', profileId)
            .catch(() => set({ backendSyncStatus: 'offline' }));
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

      clearCoachMessages: () => set({ coachMessages: [] }),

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
          },
          null,
          2
        );
      },

      wipeAllUserData: () => {
        const profileId = get().profile?.id;
        const wasDemo = get().isDemoMode;
        if (!wasDemo && profileId) {
          void apiClient.deleteUserData(profileId).catch(() => undefined);
        }
        localStorage.removeItem('fitsim_access_token');
        set({
          isAuthenticated: false,
          isDemoMode: false,
          profile: null,
          workoutPlans: [],
          sessions: [],
          poseSummaries: [],
          bodyMeasurements: [],
          coachMessages: [],
          activeWorkout: null,
          backendSyncStatus: 'idle',
        });
      },
    }),
    {
      name: 'fitsim-ai-storage-v1',
    }
  )
);
