import { beforeEach, expect, it, vi } from 'vitest';
import { createDemoProfile, createDemoSessions } from '@/data/demoData';
import { EXERCISE_MAP } from '@/data/exercises';
import { coachContext, exerciseReport, progressReport } from '../coachContext';
import { localReply, mentionedExercise } from '../coachReply';
import { previewWorkout, type WorkoutRequest } from '../coachWorkout';
import { generateDeterministicWorkoutPlan } from '../workoutRecommendation';
import { useAppStore } from '@/store/useAppStore';
import { WorkoutOutbox } from '@/lib/workoutOutbox';
import { apiClient } from '@/lib/api';

const profile = { ...createDemoProfile(), isDemoMode: false, preferredDays: ['Mon', 'Wed', 'Fri'] };
const plan = generateDeterministicWorkoutPlan({
  profile,
  splitType: 'custom',
  customExerciseIds: ['bench-press', 'plank', 'bicep-curl'],
});
const now = new Date(2026, 11, 23, 14);
plan.createdAt = new Date(2026, 11, 1).toISOString();
const ctx = coachContext(profile, plan, [], 0, 'normal', now);
beforeEach(() => {
  localStorage.clear();
  useAppStore.setState(useAppStore.getInitialState());
  vi.restoreAllMocks();
});

it('uses local dates, past scheduled days and only real completed history for a signed-in athlete', () => {
  const samples = createDemoSessions();
  const session = {
    ...samples[1],
    completedAt: now.toISOString(),
    dayId: plan.days[2].id,
    isDemoSample: false,
  };
  const summary = coachContext(
    profile,
    plan,
    [
      ...samples,
      session,
      { ...session, status: 'abandoned' },
      { ...session, completedAt: new Date(2027, 0, 2).toISOString() },
    ],
    3,
    'normal',
    now,
  );
  expect(summary.weekday).toBe('Wed');
  expect(summary.week.sessions).toEqual(1);
  expect(summary.doneToday).toBe(true);
  expect(summary.upcoming[0].day.dayName).toBe('Fri');
  expect(summary.unlogged.map((d) => d.dayName)).toEqual(['Mon']);
  expect(exerciseReport(summary, 'plank')).toContain('Longest hold: 45s');
  expect(exerciseReport(summary, 'barbell-squat')).toContain('8 reps at 80 kg');
  expect(progressReport(ctx)).toContain('No completed sessions');
  const legacy = { ...session, sets: session.sets.map((s) => ({ ...s, durationSeconds: undefined })) };
  const report = exerciseReport({ ...summary, history: [legacy] }, 'plank');
  expect(report).toContain('Hold time not recorded');
  expect(report).not.toMatch(/Most reps|Longest hold/);
});

it('keeps the requested exercise and carries time and location through a lighter follow-up', () => {
  const request = localReply('Start a 20 min plank workout at home', ctx, false)?.action as WorkoutRequest;
  const lighter = localReply('Make it easier', ctx, false, undefined, request)?.action as WorkoutRequest;
  expect(lighter).toMatchObject({ kind: 'workout', home: true, minutes: 20, focus: 'plank', reduced: true });
  const preview = previewWorkout(ctx, lighter);
  if (!('day' in preview)) throw Error(preview.error);
  expect(preview.day.exercises).toMatchObject([{ exerciseId: 'plank', targetReps: 32 }]);
  expect(preview.planId).toBeUndefined();
  expect(localReply('Start a bench press workout at home', ctx, false)?.action?.kind).toBe('planner');
  expect(localReply('How many reps should I do for squats?', ctx, false)).toBeUndefined();
  expect(localReply('How long should I rest between sets, 2 minutes?', ctx, false)).toBeUndefined();
});

it('refuses workout actions for safety concerns and never replaces an active workout', () => {
  for (const message of [
    'Make a 30-minute workout despite sharp pain',
    'I feel dizzy, show me a squat',
    'I hurt my shoulder, swap bench press',
    'prescribe steroids',
  ]) {
    const result = localReply(message, ctx, false);
    expect(result?.safetyFlagged).toBe(true);
    expect(result?.action).toBeUndefined();
  }
  expect(localReply('Start my workout', ctx, true)?.action?.kind).toBe('resume');
  expect(localReply('Start my workout', { ...ctx, readiness: 'rest' }, false)?.action?.kind).not.toBe(
    'workout',
  );
  expect(previewWorkout({ ...ctx, readiness: 'rest' }, { kind: 'workout' })).toHaveProperty('error');
});

it('parses time and equipment constraints, preserving plan, history and timed targets', () => {
  const before = JSON.stringify(plan);
  const request = localReply('Create a 30-minute home workout', ctx, false)?.action as WorkoutRequest;
  expect(request).toMatchObject({ kind: 'workout', minutes: 30, home: true });
  const preview = previewWorkout(ctx, request);
  if (!('day' in preview)) throw Error(preview.error);
  expect(preview.planId).toBeUndefined();
  expect(preview.day.estimatedMinutes).toBeLessThanOrEqual(30);
  expect(preview.day.exercises.length).toBeGreaterThan(0);
  expect(
    preview.day.exercises.every((item) =>
      EXERCISE_MAP[item.exerciseId].equipment.every((eq) => eq === 'bodyweight'),
    ),
  ).toBe(true);
  const light = previewWorkout(ctx, { kind: 'workout', reduced: true });
  if (!('day' in light)) throw Error(light.error);
  expect(light.day.exercises[1].targetReps).toBe(32);
  expect(light.baseline.exercises[1].targetReps).toBe(40);
  expect(previewWorkout(ctx, { kind: 'workout', minutes: 3 })).toHaveProperty('error');
  expect(JSON.stringify(plan)).toBe(before);
});

it('only offers compatible replacements, and skips duplicate or invalid selections', () => {
  const request = localReply("I don't have a bench", ctx, false)?.action as WorkoutRequest;
  expect(request.exclude).toEqual(['bench']);
  const preview = previewWorkout(ctx, request);
  if (!('day' in preview)) throw Error(preview.error);
  expect(preview.day.exercises[0].exerciseId).toBe('push-up');
  expect(
    preview.options
      .flatMap((o) => o.choices)
      .every((c) => !EXERCISE_MAP[c.exerciseId].equipment.includes('bench')),
  ).toBe(true);
  expect(previewWorkout(ctx, request, { 0: 'bench-press' })).toHaveProperty('error');
  expect(previewWorkout(ctx, request, { 0: 'plank' })).toHaveProperty('error');
  const filtered = previewWorkout(
    { ...ctx, profile: { ...profile, physicalLimitations: 'shoulder', experienceLevel: 'beginner' } },
    { kind: 'workout' },
  );
  if (!('day' in filtered)) throw Error(filtered.error);
  expect(
    filtered.options
      .flatMap((o) => o.choices)
      .every(
        (c) => c.exerciseId !== 'shoulder-press' && EXERCISE_MAP[c.exerciseId].difficulty !== 'advanced',
      ),
  ).toBe(true);
});

it('respects named replacements, their direction and combined exclusions', () => {
  const replace = localReply('Replace bench press with pushups', ctx, false)?.action as WorkoutRequest;
  expect(replace).toMatchObject({ kind: 'workout', swap: 'bench-press', replacement: 'push-up' });
  const preview = previewWorkout(ctx, replace);
  if (!('day' in preview)) throw Error(preview.error);
  expect(preview.changes).toEqual(['Bench Press → Push-Up']);
  for (const phrase of [
    'Replace pushups with bench press',
    'Swap bench press for plank',
    'Swap bench press for alien press',
  ]) {
    expect(localReply(phrase, ctx, false)?.action?.kind).not.toBe('workout');
  }
  const home = localReply('30 min without a bench or dumbbells', ctx, false)?.action as WorkoutRequest;
  expect(home.exclude).toEqual(['bench', 'dumbbell']);
  const pair = localReply('I only have dumbbells at home for 30 minutes', ctx, false)
    ?.action as WorkoutRequest;
  expect(pair.only).toBe('dumbbell');
  const limited = previewWorkout(ctx, pair);
  if (!('day' in limited)) throw Error(limited.error);
  expect(
    limited.day.exercises.every((item) =>
      EXERCISE_MAP[item.exerciseId].equipment.every((eq) => eq === 'dumbbell'),
    ),
  ).toBe(true);
  expect(localReply('Make a machine-only workout', ctx, false)?.action?.kind).toBe('planner');
  expect(localReply('Replace bench press with pushups', ctx, true)?.action?.kind).toBe('resume');
});

it('maps exercise aliases, follow-ups and schedule requests to allowlisted UI actions', () => {
  expect(mentionedExercise('How do I do pushups?')?.id).toBe('push-up');
  expect(localReply('Show me how to squat', ctx, false)?.action).toEqual({
    kind: 'exercise',
    exerciseId: 'barbell-squat',
  });
  expect(localReply('Show me that in 3D', ctx, false, EXERCISE_MAP.plank)?.action).toEqual({
    kind: 'exercise',
    exerciseId: 'plank',
  });
  expect(localReply('Move Monday to Tuesday', ctx, false)?.action).toEqual({
    kind: 'schedule',
    from: 'Mon',
    to: 'Tue',
  });
  expect(localReply('How is my bench press progress?', ctx, false)?.content).toContain(
    'No completed Bench Press',
  );
});

it('reorders, rejects stale edits, and undoes without replacing day IDs or history', () => {
  const store = useAppStore.getState;
  useAppStore.setState({ workoutPlans: [plan], isDemoMode: true, isAuthenticated: true, profile });
  const before = plan.days.map((d) => d.id);
  const next = [before[1], before[0], ...before.slice(2)];
  expect(store().reorderSchedule(plan.id, before, next)).toBe(true);
  expect(store().workoutPlans[0].days[1]).toMatchObject({
    dayName: 'Tue',
    dayIndex: 1,
    id: before[0],
    exercises: plan.days[0].exercises,
  });
  expect(store().reorderSchedule(plan.id, before, [...before].reverse())).toBe(false);
  const original = plan.days.map((d) => d.id);
  expect(store().reorderSchedule(plan.id, next, original)).toBe(true);
  expect(store().workoutPlans[0].days).toEqual(plan.days);
});

it('keeps failed schedule writes scoped and retries them in order', async () => {
  const queue = new WorkoutOutbox();
  const previousDayIds = plan.days.map((d) => d.id),
    dayIds = [...previousDayIds].reverse();
  const spy = vi
    .spyOn(apiClient, 'reorderSchedule')
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValue({ updated: true });
  queue.add('a', { kind: 'schedule', sessionId: plan.id, payload: { previousDayIds, dayIds } });
  await expect(queue.flush('a', () => true)).rejects.toThrow('offline');
  expect(queue.read('a')).toHaveLength(1);
  expect(queue.read('b')).toHaveLength(0);
  await queue.flush('a', () => true);
  expect(spy).toHaveBeenLastCalledWith(plan.id, previousDayIds, dayIds, 'a');
  expect(queue.read('a')).toHaveLength(0);
});
