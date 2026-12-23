import { useEffect } from 'react';
import { observeWorkoutStorage, useAppStore } from '@/store/useAppStore';

// One clock per app, not per route or 3D player. Live-pose logging and a
// detour through the studio must keep advancing the same persisted session.
export function WorkoutRestClock() {
  useEffect(observeWorkoutStorage, []);
  const sessionId = useAppStore((s) =>
    s.isAuthenticated && s.activeWorkout?.restRunning ? s.activeWorkout.sessionId : undefined,
  );
  const token = useAppStore((s) => s.activeWorkout?.restToken);
  const deadline = useAppStore((s) => s.activeWorkout?.restEndsAtMs);

  useEffect(() => {
    if (!sessionId) return;
    let timeout: number | undefined;
    let disposed = false;
    const reconcile = () => {
      if (disposed) return;
      window.clearTimeout(timeout);
      const state = useAppStore.getState();
      if (!state.isAuthenticated || state.activeWorkout?.restEndsAtMs !== deadline) return;
      const next = state.tickRestTimer(sessionId, token);
      if (next === undefined) return;
      // Wake at the next visible second boundary, including the actual deadline.
      // Never subtract ticks: background tabs and sleeping devices miss callbacks.
      timeout = window.setTimeout(reconcile, Math.max(1, next - Date.now()));
    };
    reconcile();
    window.addEventListener('pageshow', reconcile);
    window.addEventListener('focus', reconcile);
    document.addEventListener('visibilitychange', reconcile);
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      window.removeEventListener('pageshow', reconcile);
      window.removeEventListener('focus', reconcile);
      document.removeEventListener('visibilitychange', reconcile);
    };
  }, [sessionId, token, deadline]);
  return null;
}
