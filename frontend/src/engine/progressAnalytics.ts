import { EXERCISE_MAP } from '@/data/exercises';
import type {
  MuscleGroupId,
  PersonalRecord,
  WorkoutSessionRecord,
} from '@/types/fitness';

/**
 * Computes external-load training volume in kg.
 * - Standard bilateral loaded sets: reps * weightKg
 * - Unilateral exercises: reps * weightKg (assumes total working reps logged across sides, or per-side weight consistently)
 * - Bodyweight exercises with 0 external load: 0 kg external load (sets & reps still tracked separately)
 */
export function calculateSetExternalVolume(reps: number, weightKg: number): number {
  if (!Number.isFinite(reps) || !Number.isFinite(weightKg) || reps <= 0 || weightKg <= 0) {
    return 0;
  }
  return Math.round(reps * weightKg * 100) / 100;
}

export function calculateSessionVolume(session: Pick<WorkoutSessionRecord, 'sets'>): number {
  return session.sets.reduce((sum, s) => sum + calculateSetExternalVolume(s.reps, s.weightKg), 0);
}

/**
 * Epley 1RM estimate for positive loads and reps in 1..15 range.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  const clampedReps = Math.min(reps, 15);
  return Math.round(weightKg * (1 + clampedReps / 30) * 10) / 10;
}

export function derivePersonalRecords(sessions: WorkoutSessionRecord[]): PersonalRecord[] {
  const bestByExercise = new Map<string, PersonalRecord>();

  for (const session of sessions) {
    if (session.status !== 'completed') continue;
    for (const set of session.sets) {
      if (set.weightKg <= 0 || set.reps <= 0) continue;
      const e1rm = estimateOneRepMax(set.weightKg, set.reps);
      const existing = bestByExercise.get(set.exerciseId);
      if (!existing || e1rm > existing.estimated1RmKg) {
        const ex = EXERCISE_MAP[set.exerciseId];
        bestByExercise.set(set.exerciseId, {
          id: `pr-${set.exerciseId}`,
          exerciseId: set.exerciseId,
          exerciseName: ex?.name ?? set.exerciseId,
          bestWeightKg: set.weightKg,
          bestReps: set.reps,
          estimated1RmKg: e1rm,
          achievedAt: set.completedAt || session.completedAt || session.startedAt,
        });
      }
    }
  }

  return Array.from(bestByExercise.values()).sort(
    (a, b) => new Date(b.achievedAt).getTime() - new Date(a.achievedAt).getTime()
  );
}

export function computeCurrentStreakDays(sessions: WorkoutSessionRecord[], referenceDate = new Date()): number {
  const completedDates = Array.from(
    new Set(
      sessions
        .filter((s) => s.status === 'completed' && (s.completedAt || s.startedAt))
        .map((s) => (s.completedAt ?? s.startedAt).slice(0, 10))
    )
  ).sort((a, b) => (a > b ? -1 : 1));

  if (completedDates.length === 0) return 0;

  const todayStr = referenceDate.toISOString().slice(0, 10);
  const yesterday = new Date(referenceDate);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (completedDates[0] !== todayStr && completedDates[0] !== yesterdayStr) {
    return 0;
  }

  let streak = 1;
  let cursor = new Date(`${completedDates[0]}T00:00:00.000Z`);
  for (let i = 1; i < completedDates.length; i += 1) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    const expected = cursor.toISOString().slice(0, 10);
    if (completedDates[i] === expected) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function computeMuscleDistribution(
  sessions: WorkoutSessionRecord[]
): Array<{ muscle: MuscleGroupId; sets: number }> {
  const counts = new Map<MuscleGroupId, number>();
  for (const session of sessions) {
    if (session.status !== 'completed') continue;
    for (const set of session.sets) {
      const ex = EXERCISE_MAP[set.exerciseId];
      if (!ex) continue;
      for (const muscle of ex.primaryMuscles) {
        counts.set(muscle, (counts.get(muscle) ?? 0) + 1);
      }
    }
  }
  return Array.from(counts.entries())
    .map(([muscle, sets]) => ({ muscle, sets }))
    .sort((a, b) => b.sets - a.sets);
}

export function buildWeeklyVolumeSeries(
  sessions: WorkoutSessionRecord[],
  weeks = 6,
  referenceDate = new Date()
): Array<{ label: string; volumeKg: number; workouts: number; totalSets: number }> {
  const buckets: Array<{ startMs: number; endMs: number; label: string; volumeKg: number; workouts: number; totalSets: number }> = [];
  const endOfToday = new Date(referenceDate);
  endOfToday.setUTCHours(23, 59, 59, 999);

  for (let i = weeks - 1; i >= 0; i -= 1) {
    const end = new Date(endOfToday);
    end.setUTCDate(end.getUTCDate() - i * 7);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 6);
    start.setUTCHours(0, 0, 0, 0);
    const label = `${start.getUTCMonth() + 1}/${start.getUTCDate()}`;
    buckets.push({
      startMs: start.getTime(),
      endMs: end.getTime(),
      label,
      volumeKg: 0,
      workouts: 0,
      totalSets: 0,
    });
  }

  for (const session of sessions) {
    if (session.status !== 'completed') continue;
    const t = new Date(session.completedAt ?? session.startedAt).getTime();
    for (const bucket of buckets) {
      if (t >= bucket.startMs && t <= bucket.endMs) {
        bucket.workouts += 1;
        bucket.totalSets += session.sets.length;
        bucket.volumeKg += calculateSessionVolume(session);
        break;
      }
    }
  }

  return buckets.map(({ label, volumeKg, workouts, totalSets }) => ({
    label,
    volumeKg: Math.round(volumeKg),
    workouts,
    totalSets,
  }));
}

export function buildExerciseWeightProgressionSeries(
  sessions: WorkoutSessionRecord[],
  exerciseId: string
): Array<{ date: string; topWeightKg: number; estimated1RmKg: number }> {
  const points: Array<{ ts: number; date: string; topWeightKg: number; estimated1RmKg: number }> = [];
  for (const session of sessions) {
    if (session.status !== 'completed') continue;
    const matching = session.sets.filter((st) => st.exerciseId === exerciseId && st.weightKg > 0);
    if (matching.length === 0) continue;
    let topWeight = 0;
    let best1Rm = 0;
    for (const st of matching) {
      if (st.weightKg > topWeight) topWeight = st.weightKg;
      const e1rm = estimateOneRepMax(st.weightKg, st.reps);
      if (e1rm > best1Rm) best1Rm = e1rm;
    }
    const iso = session.completedAt ?? session.startedAt;
    points.push({
      ts: new Date(iso).getTime(),
      date: iso.slice(0, 10),
      topWeightKg: topWeight,
      estimated1RmKg: best1Rm,
    });
  }
  return points
    .sort((a, b) => a.ts - b.ts)
    .map(({ date, topWeightKg, estimated1RmKg }) => ({ date, topWeightKg, estimated1RmKg }));
}
