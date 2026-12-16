import { apiClient, ApiError } from './api';

export type WorkoutWrite =
  | { kind: 'abandon'; sessionId: string; payload: { durationSeconds: number } }
  | { kind: 'activate-plan'; sessionId: string; payload: { planId: string } }
  | { kind: 'delete-plan'; sessionId: string; payload: { planId: string } }
  | { kind: 'plan'; sessionId: string; payload: Parameters<typeof apiClient.generateWorkoutPlan>[0] }
  | { kind: 'profile'; sessionId: string; payload: Parameters<typeof apiClient.updateProfile>[0] }
  | { kind: 'day'; sessionId: string; payload: { planId: string; day: Parameters<typeof apiClient.updateWorkoutDay>[1] } }
  | { kind: 'pose'; sessionId: string; payload: Parameters<typeof apiClient.savePoseSummary>[0] }
  | { kind: 'measurement'; sessionId: string; payload: { id: string; weightKg: number; notes: string } }
  | { kind: 'create'; sessionId: string; payload: Parameters<typeof apiClient.createSession>[0] }
  | { kind: 'set'; sessionId: string; payload: Parameters<typeof apiClient.addSessionSet>[1] }
  | { kind: 'complete'; sessionId: string; payload: Parameters<typeof apiClient.completeSession>[1] };

/** Account-scoped, persisted FIFO. Failed writes remain for reconnect/reload retries.
 * Stable session/set IDs make an acknowledged-late retry safe on the server.
 * Never persists credentials. */
export class WorkoutOutbox {
  private running = new Map<string, Promise<void>>();
  private sequence = 0;
  constructor(private storage: () => Storage = () => localStorage) {}
  private key(user: string) { return `fitsim-workout-outbox-v1:${user}`; }
  read(user: string): WorkoutWrite[] {
    return this.entries(user).map((entry) => entry.write);
  }
  private entries(user: string): Array<{ key: string; write: WorkoutWrite; legacy?: boolean }> {
    const storage = this.storage();
    const prefix = `${this.key(user)}:item:`;
    const legacy = JSON.parse(storage.getItem(this.key(user)) ?? '[]') as WorkoutWrite[];
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    return [...legacy.map((write) => ({ key: this.key(user), write, legacy: true })),
      ...keys.sort().flatMap((key) => {
        const value = storage.getItem(key);
        return value ? [{ key, write: JSON.parse(value) as WorkoutWrite }] : [];
      })];
  }
  add(user: string, write: WorkoutWrite) {
    // A separate key per command avoids lost read/modify/write appends across tabs.
    const key = `${this.key(user)}:item:${Date.now()}:${String(this.sequence++).padStart(8, '0')}:${crypto.randomUUID()}`;
    this.storage().setItem(key, JSON.stringify(write));
  }
  clear(user: string) {
    for (const entry of this.entries(user)) this.storage().removeItem(entry.key);
    this.storage().removeItem(this.key(user));
  }
  flush(user: string, isCurrent: () => boolean): Promise<void> {
    const running = this.running.get(user);
    if (running) return running;
    const drain = async () => {
      while (isCurrent()) {
        const entry = this.entries(user)[0];
        if (!entry) return;
        const next = entry.write;
        if (next.kind === 'abandon') await apiClient.abandonSession(next.sessionId, next.payload.durationSeconds, user);
        else if (next.kind === 'activate-plan') await apiClient.updateWorkoutPlan(next.payload.planId, { isActive: true }, user);
        else if (next.kind === 'delete-plan') {
          try { await apiClient.deleteWorkoutPlan(next.payload.planId, user); }
          catch (error) {
            // A lost acknowledgement may be retried after the plan is already gone.
            if (!(error instanceof ApiError) || error.status !== 404) throw error;
          }
        }
        else if (next.kind === 'create') await apiClient.createSession(next.payload, user);
        else if (next.kind === 'plan') await apiClient.generateWorkoutPlan(next.payload, user);
        else if (next.kind === 'profile') await apiClient.updateProfile(next.payload, user);
        else if (next.kind === 'day') await apiClient.updateWorkoutDay(next.payload.planId, next.payload.day, user);
        else if (next.kind === 'set') await apiClient.addSessionSet(next.sessionId, next.payload, user);
        else if (next.kind === 'pose') await apiClient.savePoseSummary(next.payload, user);
        else if (next.kind === 'measurement') await apiClient.addBodyMeasurement(next.payload.weightKg, next.payload.notes, user, next.payload.id);
        else await apiClient.completeSession(next.sessionId, next.payload, user);
        if (entry.legacy) {
          const queue = JSON.parse(this.storage().getItem(entry.key) ?? '[]') as WorkoutWrite[];
          queue.shift();
          this.storage().setItem(entry.key, JSON.stringify(queue));
        } else this.storage().removeItem(entry.key);
      }
    };
    // Serialize tabs too when Web Locks is available.
    const promise = Promise.resolve().then(() => typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(this.key(user), drain) : drain())
      .finally(() => this.running.delete(user));
    this.running.set(user, promise);
    return promise;
  }
}
