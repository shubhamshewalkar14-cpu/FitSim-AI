import type { WorkoutSessionRecord } from '@/types/fitness';
import { calculateSessionVolume } from './progressAnalytics';

/** A local-calendar week, not a rolling seven-day window or a UTC date slice. */
export function summarizeTrainingWeek(sessions: WorkoutSessionRecord[], now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const completed = sessions.filter((session) => {
    const timestamp = new Date(session.completedAt ?? session.startedAt).getTime();
    return session.status === 'completed' && timestamp >= start.getTime() && timestamp < end.getTime() && timestamp <= now.getTime();
  });
  return {
    sessions: completed.length,
    trainingDays: new Set(completed.map((session) => new Date(session.completedAt ?? session.startedAt).toDateString())).size,
    sets: completed.reduce((total, session) => total + session.sets.length, 0),
    minutes: Math.round(completed.reduce((total, session) => total + Math.max(0, session.durationSeconds || 0), 0) / 60),
    volumeKg: completed.reduce((total, session) => total + calculateSessionVolume(session), 0),
  };
}
