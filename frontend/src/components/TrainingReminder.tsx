import {useDeviceData} from '@/lib/useDeviceData';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { localDay } from '@/lib/deviceData';
import { trainingDays, reminderDue } from '@/engine/trainingCalendar';
import { Card, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function TrainingReminder() {
  const { data, save } = useDeviceData();
  const { sessions, profile, activeWorkout, isDemoMode } = useAppStore();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!data.reminder) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, [data.reminder]);
  if (
    activeWorkout ||
    !profile ||
    !reminderDue(now, data.reminder, profile.preferredDays, data.dismissed) ||
    trainingDays(sessions, isDemoMode, now).has(localDay(now))
  )
    return null;
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-panel p-4 text-sm"
    >
      <span>Training day · Check how you feel before starting.</span>
      <Link className="section-link" to="/workout-planner">
        Review plan
      </Link>
      <Button variant="ghost" onClick={() => save((d) => ({ ...d, dismissed: localDay(now) }))}>
        Dismiss today
      </Button>
    </div>
  );
}
export function ReminderSettings() {
  const { data, save } = useDeviceData();
  const days = useAppStore((s) => s.profile?.preferredDays ?? []);
  const [message, setMessage] = useState('');
  const setTime = (value?: string) =>
    setMessage(
      save((d) => ({ ...d, reminder: value, dismissed: undefined }))
        ? value
          ? 'Reminder saved.'
          : 'Reminder off.'
        : 'Could not save reminder.',
    );
  return (
    <Card className="space-y-3">
      <CardTitle>Training reminder</CardTitle>
      <p className="text-sm text-muted">
        Appears only while FitSim is open on this device, on your preferred days (
        {days.join(', ') || 'none selected'}). No push notifications.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setTime(String(new FormData(e.currentTarget).get('time')));
        }}
      >
        <label>
          Local time
          <input
            className="ml-2 rounded-lg border border-line bg-canvas p-2"
            type="time"
            name="time"
            required
            defaultValue={data.reminder ?? '18:00'}
          />
        </label>
        <Button type="submit" variant="secondary">
          Save reminder
        </Button>
        {data.reminder && (
          <Button type="button" variant="ghost" onClick={() => setTime()}>
            Turn off
          </Button>
        )}
      </form>
      <p className="text-sm text-muted" role="status">
        {message || (data.reminder ? 'On at ' + data.reminder : 'Off')}
      </p>
    </Card>
  );
}
