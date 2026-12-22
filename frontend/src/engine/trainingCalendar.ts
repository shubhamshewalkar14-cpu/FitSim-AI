import type { WorkoutSessionRecord } from '@/types/fitness';
import { localDay } from '@/lib/deviceData';

export function trainingDays(sessions: WorkoutSessionRecord[], demo: boolean, now = new Date()) {
  const days = new Map<string, WorkoutSessionRecord[]>();
  for (const row of sessions) {
    if (row.status !== 'completed' || !row.sets.length || (!demo && row.isDemoSample)) continue;
    const when = new Date(row.completedAt ?? row.startedAt);
    if (!Number.isFinite(+when) || when > now) continue;
    const key = localDay(when);
    days.set(key, [...(days.get(key) ?? []), row]);
  }
  return days;
}
export function milestones(days: Map<string, WorkoutSessionRecord[]>) {
  const dates = [...days.keys()].sort();
  const afterBreak = dates.some(
    (key, i) => i > 0 && Date.parse(key) - Date.parse(dates[i - 1]) >= 2 * 86400000,
  );
  const weeks = new Set(
    dates.map((key) => {
      const d = new Date(key + 'T12:00:00');
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      return localDay(d);
    }),
  );
  return [
    {
      label: 'First session',
      description: 'Log a completed workout with at least one set.',
      earned: dates.length > 0,
    },
    {
      label: 'Welcome back',
      description: 'Train again after a full day without a logged session.',
      earned: afterBreak,
    },
    {
      label: 'Four training weeks',
      description: 'Log sessions in four distinct weeks. Rest days never reset progress.',
      earned: weeks.size >= 4,
    },
  ];
}
export function reminderDue(
  now: Date,
  time: string | undefined,
  preferred: string[],
  dismissed: string | undefined,
) {
  return (
    !!time &&
    dismissed !== localDay(now) &&
    preferred.includes(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][now.getDay()]) &&
    now.toTimeString().slice(0, 5) >= time
  );
}
