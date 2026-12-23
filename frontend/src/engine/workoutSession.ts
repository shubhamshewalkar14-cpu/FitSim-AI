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
  // Explicitly visiting a finished slot is not an overdue rest.
  reviewingCompleted?: boolean;
  summaryReady?: boolean;
  restEndsAtMs?: number;
  restToken?: string;
}

// Queue occurrence distinguishes repeated exercises. Allocate unindexed legacy sets
// in queue order rather than crediting every repetition of the same exercise.
export function setsForQueueItem(active: ActiveWorkoutState, index = active.currentExerciseIndex) {
  const item = active.exerciseQueue[index];
  if (!item) return [];
  const matches = active.loggedSets.filter((s) => s.exerciseId === item.exerciseId);
  if (!matches.some((s) => s.queueIndex == null)) return matches.filter((s) => s.queueIndex === index);
  const earlier = active.exerciseQueue
    .slice(0, index)
    .reduce((n, slot) => n + (slot.exerciseId === item.exerciseId ? slot.targetSets : 0), 0);
  let legacyIndex = 0;
  return matches.filter((s) => {
    if (s.queueIndex != null) return s.queueIndex === index;
    const position = legacyIndex++;
    return position >= earlier && position < earlier + item.targetSets;
  });
}

function nextUnfinishedIndex(active: ActiveWorkoutState) {
  return active.exerciseQueue.findIndex(
    (slot, index) =>
      index > active.currentExerciseIndex && setsForQueueItem(active, index).length < slot.targetSets,
  );
}

// The logger, countdown and transition all use the same post-save set count.
// Keep the just-completed set on screen until rest actually ends.
export function workoutStep(active: ActiveWorkoutState) {
  const index = active.currentExerciseIndex;
  const item = active.exerciseQueue[index];
  const sets = setsForQueueItem(active);
  const complete = sets.length >= item.targetSets;
  const setNumber = Math.min(item.targetSets, Math.max(1, sets.length + (active.pendingAdvance ? 0 : 1)));
  const nextIndex = complete ? nextUnfinishedIndex(active) : index;
  return { sets, complete, setNumber, nextIndex };
}

function stopRest(active: ActiveWorkoutState): ActiveWorkoutState {
  return {
    ...active,
    restRunning: false,
    restRemainingSeconds: 0,
    restEndsAtMs: undefined,
    restToken: undefined,
  };
}

function enterStep(active: ActiveWorkoutState, index: number): ActiveWorkoutState {
  return {
    ...stopRest(active),
    currentExerciseIndex: index < 0 ? active.currentExerciseIndex : index,
    summaryReady: index < 0,
    reviewingCompleted: false,
    pendingAdvance: false,
  };
}

export function moveToNextExercise(active: ActiveWorkoutState) {
  return enterStep(active, nextUnfinishedIndex(active));
}

export function progressWorkout(active: ActiveWorkoutState) {
  return enterStep(active, workoutStep(active).nextIndex);
}

export function finishRest(active: ActiveWorkoutState): ActiveWorkoutState {
  return active.pendingAdvance && active.autoAdvance !== false ? progressWorkout(active) : stopRest(active);
}

// Used for both page reloads and account-switch snapshots. Recover orphaned
// transitions without restarting a full rest or re-submitting a logged set.
export function restoreWorkout(saved: ActiveWorkoutState, now = Date.now()): ActiveWorkoutState {
  const active = { ...saved, autoAdvance: saved.autoAdvance ?? true };
  const item = active.exerciseQueue[active.currentExerciseIndex];
  if (!item || active.summaryReady || active.reviewingCompleted)
    return stopRest({ ...active, pendingAdvance: false });
  const { sets, complete } = workoutStep(active);
  const last = sets.at(-1);
  const remaining = Math.max(0, active.restRemainingSeconds || 0);
  const pending = complete || (active.pendingAdvance ?? (active.restRunning || remaining > 0));
  const state = { ...active, pendingAdvance: pending };
  if (state.isPaused) return { ...state, restRunning: false, restEndsAtMs: undefined };
  if (!state.restRunning && !pending) return state;
  let deadline = state.restEndsAtMs;
  if (deadline == null || !Number.isFinite(deadline)) {
    deadline = now + remaining * 1000;
    if (pending && last) {
      const originalDeadline = Date.parse(last.completedAt) + item.restSeconds * 1000;
      if (Number.isFinite(originalDeadline)) deadline = Math.min(deadline, originalDeadline);
    }
  }
  if (deadline <= now) return finishRest(state);
  return {
    ...state,
    restRunning: true,
    restToken: state.restToken ?? last?.id ?? state.sessionId,
    restEndsAtMs: deadline,
    restRemainingSeconds: Math.ceil((deadline - now) / 1000),
  };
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
