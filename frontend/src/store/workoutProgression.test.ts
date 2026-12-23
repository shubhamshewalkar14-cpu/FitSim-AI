import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setsForQueueItem, useAppStore } from './useAppStore';
import { apiClient } from '@/lib/api';
import { WorkoutOutbox } from '@/lib/workoutOutbox';
import { createDemoProfile } from '@/data/demoData';

const store = () => useAppStore.getState();
const active = () => store().activeWorkout!;
function log() {
  const item = active().exerciseQueue[active().currentExerciseIndex];
  return store().logWorkoutSet({ exerciseId: item.exerciseId, setNumber: setsForQueueItem(active()).length + 1,
    reps: item.exerciseId === 'plank' ? 0 : 8, durationSeconds: item.exerciseId === 'plank' ? 35 : undefined,
    weightKg: item.exerciseId === 'plank' ? 0 : 12.5, trackingSource: 'manual' });
}
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-16T00:00:00Z'));
  localStorage.clear(); useAppStore.setState(useAppStore.getInitialState());
  useAppStore.setState({ isDemoMode: true });
  store().startQuickWorkoutSession('Progression', ['bicep-curl', 'plank']);
  useAppStore.setState({ activeWorkout: { ...active(), exerciseQueue: active().exerciseQueue.map((item) => ({ ...item, restSeconds: 5 })) } });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); useAppStore.setState(useAppStore.getInitialState()); localStorage.clear(); });

it('starting from another entry point preserves unfinished sets and rest state', () => {
  log();
  const previous = active();
  expect(store().startQuickWorkoutSession('Other workout', ['plank'])).toBe(previous.sessionId);
  expect(store().startWorkoutSession({ id: 'other', title: 'Other day', exercises: [], dayIndex: 0,
    dayName: 'Mon', isRestDay: false, warmupGuidance: '', estimatedMinutes: 30 })).toBe(previous.sessionId);
  expect(active()).toEqual(previous);
});

it('saves actual first/intermediate/final sets, advancing only after their rest', () => {
  for (let set = 1; set <= 3; set++) {
    expect(log()).toBe(true);
    expect(active().loggedSets.at(-1)).toMatchObject({ reps: 8, weightKg: 12.5, setNumber: set });
    expect(active().currentExerciseIndex).toBe(0);
    vi.advanceTimersByTime(5000); store().tickRestTimer();
    expect(active().restRunning).toBe(false);
    expect(active().currentExerciseIndex).toBe(set === 3 ? 1 : 0);
  }
  expect(setsForQueueItem(active())).toHaveLength(0);
});

it('Skip Rest uses the same transition, and duplicate set/rest callbacks cannot advance twice', () => {
  expect(log()).toBe(true);
  const old = { session: active().sessionId, token: active().restToken };
  expect(log()).toBe(false); expect(active().loggedSets).toHaveLength(1);
  store().clearRestTimer(); store().clearRestTimer();
  expect(log()).toBe(true);
  vi.advanceTimersByTime(5000);
  store().tickRestTimer(old.session, old.token);
  expect(active().pendingAdvance).toBe(true);
  store().tickRestTimer(); store().tickRestTimer();
  expect(active().loggedSets).toHaveLength(2);
  expect(active().currentExerciseIndex).toBe(0);
});

it('final timed set opens a persistent summary; saving twice produces one workout', async () => {
  store().skipActiveExercise();
  for (let n = 0; n < 3; n++) { log(); store().clearRestTimer(); }
  expect(active().summaryReady).toBe(true);
  expect(active().loggedSets[0]).toMatchObject({ reps: 0, durationSeconds: 35, weightKg: 0 });
  await useAppStore.persist.rehydrate();
  expect(active().summaryReady).toBe(true);
  expect(log()).toBe(false);
  expect(store().completeActiveWorkout('moderate')?.sets).toHaveLength(3);
  expect(store().completeActiveWorkout('moderate')).toBeNull();
  expect(store().sessions).toHaveLength(1);
});

it('rest deadline and progress survive refresh and overdue rest advances exactly once', async () => {
  log(); vi.advanceTimersByTime(2000);
  await useAppStore.persist.rehydrate(); store().tickRestTimer();
  expect(active().restRemainingSeconds).toBe(3);
  vi.advanceTimersByTime(10000);
  await useAppStore.persist.rehydrate(); store().tickRestTimer(); store().tickRestTimer();
  expect(active().pendingAdvance).toBe(false);
  expect(active().loggedSets).toHaveLength(1);
  expect(log()).toBe(true);
});

it('Auto Advance off waits for Continue after both expiry and Skip Rest', () => {
  store().setAutoAdvance(false);
  log(); vi.advanceTimersByTime(5000); store().tickRestTimer();
  expect(active().pendingAdvance).toBe(true); expect(log()).toBe(false);
  store().advanceAfterRest(); expect(log()).toBe(true);
  store().clearRestTimer(); expect(active().pendingAdvance).toBe(true);
  store().advanceAfterRest(); log(); store().clearRestTimer();
  expect(active().currentExerciseIndex).toBe(0);
  store().advanceAfterRest(); store().advanceAfterRest();
  expect(active().currentExerciseIndex).toBe(1);
});

it('reselecting the current exercise cannot consume its rest or strand a completed slot', () => {
  for (let n = 1; n <= 3; n++) {
    expect(log()).toBe(true);
    const resting = active();
    store().setActiveExerciseIndex(0);
    expect(active()).toBe(resting);
    vi.advanceTimersByTime(5000);
    store().tickRestTimer(resting.sessionId, resting.restToken);
    expect(active().currentExerciseIndex).toBe(n === 3 ? 1 : 0);
  }
});

it('enabling auto advance honors an active deadline and releases a finished rest exactly once', () => {
  store().setAutoAdvance(false);
  log();
  store().setAutoAdvance(true);
  expect(active().restRunning).toBe(true);
  store().clearRestTimer();
  log(); store().clearRestTimer();
  store().setAutoAdvance(false);
  log();
  const last = active();
  vi.advanceTimersByTime(5000);
  store().tickRestTimer();
  expect(active()).toMatchObject({ currentExerciseIndex: 0, pendingAdvance: true, restRunning: false });
  store().setAutoAdvance(true);
  store().tickRestTimer(last.sessionId, last.restToken);
  store().advanceAfterRest();
  expect(active()).toMatchObject({ currentExerciseIndex: 1, pendingAdvance: false, summaryReady: false });
  expect(active().loggedSets).toHaveLength(3);
});

it('rejects stale skips, stale session submissions and previous slots with the same exercise', () => {
  store().replaceActiveExercise(1, 'bicep-curl');
  log();
  const first = active();
  store().clearRestTimer();
  log();
  store().clearRestTimer(first.sessionId, first.restToken);
  expect(active().restRunning).toBe(true);
  store().clearRestTimer();
  log(); store().clearRestTimer();
  const previous = { exerciseId: 'bicep-curl', setNumber: 1, queueIndex: 0,
    weightKg: 10, reps: 8, trackingSource: 'manual' as const };
  expect(store().logWorkoutSet(previous, first.sessionId)).toBe(false);
  expect(store().logWorkoutSet({ ...previous, queueIndex: 1 }, 'prior-session')).toBe(false);
  expect(setsForQueueItem(active())).toHaveLength(0);
  expect(log()).toBe(true);
  expect(setsForQueueItem(active())).toHaveLength(1);
});

it.each([true, false])('recovers a stopped final rest with pendingAdvance=%s but preserves deliberate review', async (pendingAdvance) => {
  for (let n = 0; n < 3; n++) { log(); store().clearRestTimer(); }
  const logged = active().loggedSets;
  useAppStore.setState({ activeWorkout: { ...active(), currentExerciseIndex: 0, pendingAdvance } });
  await useAppStore.persist.rehydrate();
  expect(active().currentExerciseIndex).toBe(1);
  expect(active().loggedSets).toEqual(logged);
  store().setActiveExerciseIndex(0);
  await useAppStore.persist.rehydrate();
  expect(active()).toMatchObject({ reviewingCompleted: true, currentExerciseIndex: 0 });
  expect(log()).toBe(false);
});

it('advances past already finished later slots and opens the summary only at the end', () => {
  const [curl, plank] = active().exerciseQueue;
  useAppStore.setState({ activeWorkout: { ...active(), exerciseQueue: [curl, plank, curl] } });
  store().setActiveExerciseIndex(1);
  for (let n = 0; n < 3; n++) { log(); store().clearRestTimer(); }
  store().setActiveExerciseIndex(0);
  for (let n = 0; n < 3; n++) { log(); store().clearRestTimer(); }
  expect(active()).toMatchObject({ currentExerciseIndex: 2, summaryReady: false });
  expect(setsForQueueItem(active())).toEqual([]);
  for (let n = 0; n < 3; n++) { log(); store().clearRestTimer(); }
  expect(active().summaryReady).toBe(true);
  expect(active().loggedSets).toHaveLength(9);
});

it('does not credit legacy sets to every occurrence of a repeated exercise', async () => {
  const slot = active().exerciseQueue[0];
  useAppStore.setState({ activeWorkout: { ...active(), exerciseQueue: [slot, slot] } });
  for (let n = 0; n < 3; n++) { log(); store().clearRestTimer(); }
  useAppStore.setState({ activeWorkout: { ...active(),
    loggedSets: active().loggedSets.map(set => ({ ...set, queueIndex: undefined })) } });
  await useAppStore.persist.rehydrate();
  expect(setsForQueueItem(active(), 0)).toHaveLength(3);
  expect(setsForQueueItem(active(), 1)).toHaveLength(0);
  expect(log()).toBe(true);
  expect(active().loggedSets.at(-1)).toMatchObject({queueIndex: 1, setNumber: 1});
});

it('pause freezes rest; resume uses remaining time rather than elapsed paused time', () => {
  log(); vi.advanceTimersByTime(2000); store().togglePauseWorkout();
  vi.advanceTimersByTime(20000); store().tickRestTimer(); store().clearRestTimer();
  expect(active().restRemainingSeconds).toBe(3);
  store().togglePauseWorkout(); vi.advanceTimersByTime(3000); store().tickRestTimer();
  expect(active().pendingAdvance).toBe(false);
});

it('manual navigation cancels the previous rest and repeated exercises have separate set counts', () => {
  log(); const token = active().restToken;
  store().skipActiveExercise(); store().replaceActiveExercise(1, 'bicep-curl');
  expect(setsForQueueItem(active())).toHaveLength(0);
  store().tickRestTimer(active().sessionId, token);
  expect(log()).toBe(true);
  expect(active().loggedSets.map((s) => s.queueIndex)).toEqual([0, 1]);
});

it('zero-rest sets transition once on reconciliation and stale session callbacks do nothing', () => {
  useAppStore.setState({ activeWorkout: { ...active(), exerciseQueue: [{ ...active().exerciseQueue[0], targetSets: 1, restSeconds: 0 }] } });
  log(); store().tickRestTimer('another-session'); expect(active().summaryReady).not.toBe(true);
  store().tickRestTimer(); store().tickRestTimer(); expect(active().summaryReady).toBe(true);
});

it('old persisted rest state is upgraded without losing existing set records', async () => {
  log(); const saved = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!);
  delete saved.state.activeWorkout.pendingAdvance; delete saved.state.activeWorkout.restEndsAtMs;
  delete saved.state.activeWorkout.autoAdvance;
  localStorage.setItem('fitsim-ai-storage-v1', JSON.stringify(saved));
  await useAppStore.persist.rehydrate();
  expect(active().autoAdvance).toBe(true); expect(active().pendingAdvance).toBe(true);
  vi.advanceTimersByTime(5000); store().tickRestTimer();
  expect(active().pendingAdvance).toBe(false); expect(active().loggedSets).toHaveLength(1);
});

it('recovers a legacy workout stuck after its final set and already-expired rest', async () => {
  log(); const saved = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!);
  const old = saved.state.activeWorkout;
  old.exerciseQueue[0].targetSets = 1;
  old.restRemainingSeconds = 0; old.restRunning = false;
  delete old.pendingAdvance; delete old.restEndsAtMs; delete old.restToken;
  localStorage.setItem('fitsim-ai-storage-v1', JSON.stringify(saved));
  await useAppStore.persist.rehydrate(); store().tickRestTimer();
  expect(active().currentExerciseIndex).toBe(1);
  expect(active().loggedSets).toHaveLength(1);
});

it('discarding stops a workout without deleting already recorded sets or counting it as completed', () => {
  log(); store().discardActiveWorkout(); store().discardActiveWorkout();
  expect(store().activeWorkout).toBeNull();
  expect(store().sessions).toHaveLength(1);
  expect(store().sessions[0].status).toBe('abandoned');
  expect(store().sessions[0].sets).toHaveLength(1);
});

it.each(['completed', 'abandoned'] as const)('finalizing as %s replaces the hydrated session snapshot', (status) => {
  const id = active().sessionId;
  const record = {
    id, title: active().title, status: 'in_progress' as const, startedAt: new Date().toISOString(),
    sets: [], durationSeconds: 0, totalVolumeKg: 0,
  };
  const other = { ...record, id: 'another-workout' };
  useAppStore.setState({ sessions: [record, other] });
  log();
  if (status === 'completed') store().completeActiveWorkout('moderate');
  else store().discardActiveWorkout();
  expect(store().sessions).toHaveLength(2);
  expect(store().sessions[0]).toMatchObject({ id, status, sets: [{ setNumber: 1 }] });
  expect(store().sessions[1]).toEqual(other);
});

it('backend failure retains stable IDs without blocking local progress; retry drains once', async () => {
  vi.useRealTimers();
  vi.spyOn(apiClient, 'addSessionSet').mockRejectedValue(new Error('offline'));
  vi.spyOn(apiClient, 'completeSession').mockResolvedValue({} as never);
  const profile = { ...createDemoProfile(), id: 'progression-offline', isDemoMode: false };
  useAppStore.setState({ profile, isAuthenticated: true, isDemoMode: false });
  log(); store().clearRestTimer(); log();
  await vi.waitFor(() => expect(store().backendSyncStatus).toBe('offline'));
  expect(active().loggedSets).toHaveLength(2);
  const ids = active().loggedSets.map((s) => s.id);
  store().completeActiveWorkout('moderate');
  await vi.waitFor(() => expect(store().backendSyncStatus).toBe('offline'));
  const box = new WorkoutOutbox(); expect(box.read(profile.id)).toHaveLength(3);
  vi.mocked(apiClient.addSessionSet).mockResolvedValue({ id: '', total_volume_kg: 0 });
  vi.mocked(apiClient.addSessionSet).mockClear();
  await box.flush(profile.id, () => true); await box.flush(profile.id, () => true);
  expect(vi.mocked(apiClient.addSessionSet).mock.calls.map((call) => call[1].id)).toEqual(ids);
  expect(apiClient.completeSession).toHaveBeenCalledTimes(1); expect(box.read(profile.id)).toEqual([]);
});
