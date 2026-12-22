import { it, expect } from 'vitest';
import { trainingDays, milestones, reminderDue } from '../trainingCalendar';
import type { WorkoutSessionRecord } from '@/types/fitness';
const sample = (day: number) =>
  ({
    status: 'completed',
    sets: [{}],
    completedAt: new Date(2026, 0, day, 22).toISOString(),
  }) as WorkoutSessionRecord;
it('groups by local date, ignores samples and future/empty workouts, and rewards a return without a daily streak', () => {
  const sessions = [
    sample(1),
    sample(1),
    sample(3),
    { ...sample(4), isDemoSample: true },
    sample(10),
    { ...sample(2), sets: [] },
  ];
  const days = trainingDays(sessions, false, new Date(2026, 0, 6));
  expect(days.size).toBe(2);
  expect(days.get('2026-01-01')).toHaveLength(2);
  expect(milestones(days).map((m) => m.earned)).toEqual([true, true, false]);
});
it('reminders respect local scheduled weekdays, time and dismissal', () => {
  const d = new Date(2026, 0, 5, 10, 30);
  expect(reminderDue(d, '10:30', ['Mon'], undefined)).toBe(true);
  expect(reminderDue(d, '10:31', ['Mon'], undefined)).toBe(false);
  expect(reminderDue(d, '10:30', ['Mon'], '2026-01-05')).toBe(false);
  expect(reminderDue(d, '10:00', ['Tue'], undefined)).toBe(false);
});
