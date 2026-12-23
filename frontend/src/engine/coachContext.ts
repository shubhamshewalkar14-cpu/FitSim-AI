import { EXERCISE_MAP } from '@/data/exercises';
import { localDay } from '@/lib/deviceData';
import type { LoggedSet, UserProfile, WorkoutPlan, WorkoutSessionRecord } from '@/types/fitness';
import { summarizeTrainingWeek } from './dashboardSummary';
import type { Readiness } from './program';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const end = (session: WorkoutSessionRecord) => new Date(session.completedAt ?? session.startedAt);

export function coachContext(
  profile: UserProfile,
  plan: WorkoutPlan | undefined,
  sessions: WorkoutSessionRecord[],
  programWeek: number,
  readiness: Readiness,
  now = new Date(),
) {
  const history = sessions
    .filter((s) => s.status === 'completed' && end(s) <= now && (!s.isDemoSample || profile.isDemoMode))
    .sort((a, b) => +end(b) - +end(a));
  const todayIndex = (now.getDay() + 6) % 7;
  const weekday = WEEKDAYS[todayIndex];
  const today = plan?.days.find((d) => d.dayName === weekday);
  const doneToday =
    !!today && history.some((s) => s.dayId === today.id && localDay(end(s)) === localDay(now));
  const upcoming = (plan?.days ?? [])
    .filter((d) => !d.isRestDay && d.exercises.length)
    .map((day) => ({ day, offset: (day.dayIndex - todayIndex + 7) % 7 || (doneToday ? 7 : 0) }))
    .sort((a, b) => a.offset - b.offset);
  const week = summarizeTrainingWeek(history, now);
  const previousEnd = new Date(now);
  previousEnd.setDate(now.getDate() - todayIndex);
  previousEnd.setHours(0, 0, 0, -1);
  const previous = summarizeTrainingWeek(history, previousEnd);
  // Don't mark today, dates before plan creation, or rescheduled sessions as missed.
  const unlogged = (plan?.days ?? []).filter((day) => {
    if (day.isRestDay || !day.exercises.length || day.dayIndex >= todayIndex) return false;
    const due = new Date(now);
    due.setDate(now.getDate() - todayIndex + day.dayIndex);
    due.setHours(23, 59, 59, 999);
    return (
      +new Date(plan!.createdAt) <= +due &&
      !history.some((s) => end(s) > previousEnd && (s.dayId === day.id || localDay(end(s)) === localDay(due)))
    );
  });
  return {
    profile,
    plan,
    history,
    programWeek,
    readiness,
    weekday,
    today,
    doneToday,
    upcoming,
    week,
    previous,
    unlogged,
  };
}
export type CoachContext = ReturnType<typeof coachContext>;

function measurement(set: LoggedSet) {
  if (EXERCISE_MAP[set.exerciseId]?.movementPattern === 'core_stability' && !set.durationSeconds)
    return 'Hold time not recorded';
  const load = set.weightKg ? ' at ' + set.weightKg + ' kg' : '';
  const effort = set.rpe != null ? ' · RPE ' + set.rpe : '';
  return (set.durationSeconds != null ? set.durationSeconds + 's' : set.reps + ' reps') + load + effort;
}

export function exerciseReport(ctx: CoachContext, id: string) {
  const sessions = ctx.history.filter((s) => s.sets.some((set) => set.exerciseId === id));
  const name = EXERCISE_MAP[id].name;
  if (!sessions.length) return 'No completed ' + name + ' sets in your history yet.';
  const lines = sessions.slice(0, 2).map((s, i) => {
    const sets = s.sets.filter((set) => set.exerciseId === id);
    return (
      (i ? 'Previous' : 'Latest') +
      ' (' +
      localDay(end(s)) +
      '): ' +
      sets.map(measurement).join(', ') +
      (s.perceivedDifficulty ? '. Session effort: ' + s.perceivedDifficulty.replace('_', ' ') : '')
    );
  });
  const all = sessions.flatMap((s) => s.sets.filter((set) => set.exerciseId === id));
  const timed =
    EXERCISE_MAP[id].movementPattern === 'core_stability' || all.some((s) => s.durationSeconds != null);
  const sets = timed ? all.filter((s) => (s.durationSeconds ?? 0) > 0) : all;
  if (!sets.length) return ['**' + name + '**', ...lines].join('\n');
  const best = sets.reduce((a, b) =>
    timed
      ? (a.durationSeconds ?? 0) >= (b.durationSeconds ?? 0)
        ? a
        : b
      : a.weightKg > b.weightKg || (a.weightKg === b.weightKg && a.reps >= b.reps)
        ? a
        : b,
  );
  return [
    '**' + name + '**',
    ...lines,
    (timed ? 'Longest hold' : best.weightKg ? 'Heaviest set' : 'Most reps in a set') +
      ': ' +
      measurement(best) +
      '.',
  ].join('\n');
}

export function progressReport(ctx: CoachContext) {
  const { history, week, previous, unlogged } = ctx;
  if (!history.length)
    return 'No completed sessions yet. Finish a workout to see your sets, effort and progress here.';
  const latest = history[0];
  const ids = [...new Set(latest.sets.map((s) => s.exerciseId))].filter((id) => EXERCISE_MAP[id]);
  return [
    '**This week so far** · ' +
      week.sessions +
      ' sessions on ' +
      week.trainingDays +
      ' days, ' +
      week.sets +
      ' sets, ' +
      week.minutes +
      ' min and ' +
      Math.round(week.volumeKg).toLocaleString() +
      ' kg external volume.',
    'Previous full week: ' +
      previous.sessions +
      ' sessions, ' +
      previous.sets +
      ' sets. Holds and unloaded movements count as sets, not external weight.',
    unlogged.length
      ? 'No workout logged for ' + unlogged.map((d) => d.dayName).join(', ') + ' on the current schedule.'
      : '',
    'Last completed: ' + latest.title + ' · ' + localDay(end(latest)) + '.',
    ...ids.slice(0, 2).map((id) => exerciseReport(ctx, id)),
    latest.perceivedDifficulty === 'very_hard'
      ? 'Your last session was rated very hard. Consider the lighter check-in or a recovery day.'
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}
