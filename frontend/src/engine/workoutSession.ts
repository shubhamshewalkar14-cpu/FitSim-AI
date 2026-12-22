import type { LoggedSet, WorkoutSessionRecord } from '@/types/fitness';
import type { WorkoutWrite } from '@/lib/workoutOutbox';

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
  pausedAtMs?: number;
  isPaused: boolean;
  restRemainingSeconds: number;
  restRunning: boolean;
  loggedSets: LoggedSet[];
  autoAdvance?: boolean;
  pendingAdvance?: boolean;
  summaryReady?: boolean;
  restEndsAtMs?: number;
  restToken?: string;
}

// Queue occurrence distinguishes repeated exercises; legacy sets fall back to exercise ID.
export function setsForQueueItem(active: ActiveWorkoutState, index = active.currentExerciseIndex) {
  const item = active.exerciseQueue[index];
  return active.loggedSets.filter(
    (s) => s.exerciseId === item?.exerciseId && (s.queueIndex === undefined || s.queueIndex === index),
  );
}
export function moveToNextExercise(active: ActiveWorkoutState): ActiveWorkoutState {
  const next = active.currentExerciseIndex + 1;
  return {
    ...active,
    currentExerciseIndex: Math.min(next, active.exerciseQueue.length - 1),
    summaryReady: next >= active.exerciseQueue.length,
    pendingAdvance: false,
    restRunning: false,
    restRemainingSeconds: 0,
    restEndsAtMs: undefined,
    restToken: undefined,
  };
}
export function progressWorkout(active: ActiveWorkoutState): ActiveWorkoutState {
  const item = active.exerciseQueue[active.currentExerciseIndex];
  if (item && setsForQueueItem(active).length >= item.targetSets) return moveToNextExercise(active);
  return {
    ...active,
    pendingAdvance: false,
    restRunning: false,
    restRemainingSeconds: 0,
    restEndsAtMs: undefined,
    restToken: undefined,
  };
}
export function finishRest(active: ActiveWorkoutState): ActiveWorkoutState {
  const ready = {
    ...active,
    restRunning: false,
    restRemainingSeconds: 0,
    restEndsAtMs: undefined,
    restToken: undefined,
  };
  return active.pendingAdvance && active.autoAdvance !== false ? progressWorkout(ready) : ready;
}

export function mergeSessions(
  local: WorkoutSessionRecord[],
  remote: WorkoutSessionRecord[],
  conflicts: WorkoutWrite[],
) {
  const pinned = new Set(conflicts.map((w) => w.sessionId));
  const result = new Map(local.map((s) => [s.id, s]));
  for (const session of remote)
    if (!pinned.has(session.id) || !result.has(session.id)) result.set(session.id, session);
  return [...result.values()].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}
