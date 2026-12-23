import { apiClient, ApiError } from './api';

export type WorkoutWrite =
  | { kind: 'schedule'; sessionId: string; payload: { previousDayIds: string[]; dayIds: string[] } }
  | { kind: 'journal'; sessionId: string; payload: Parameters<typeof apiClient.saveJournal>[0] }
  | { kind: 'abandon'; sessionId: string; payload: { durationSeconds: number } }
  | { kind: 'activate-plan'; sessionId: string; payload: { planId: string } }
  | { kind: 'delete-plan'; sessionId: string; payload: { planId: string } }
  | { kind: 'plan'; sessionId: string; payload: Parameters<typeof apiClient.generateWorkoutPlan>[0] }
  | { kind: 'profile'; sessionId: string; payload: Parameters<typeof apiClient.updateProfile>[0] }
  | {
      kind: 'day';
      sessionId: string;
      payload: { planId: string; day: Parameters<typeof apiClient.updateWorkoutDay>[1] };
    }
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
  private rejected = new Map<string, string>();

  conflicts(user: string): WorkoutWrite[] {
    return JSON.parse(this.storage().getItem(this.key(user) + ':conflicts') ?? '[]');
  }
  rejectedHead(user: string) {
    const head = this.entries(user)[0];
    return head && JSON.stringify(head) === this.rejected.get(user) ? head.write : undefined;
  }
  async archiveConflict(user: string, expected: WorkoutWrite, isCurrent: () => boolean) {
    const move = () => {
      const head = this.rejectedHead(user);
      if (!isCurrent() || !head || JSON.stringify(head) !== JSON.stringify(expected))
        throw Error('Queue changed. Retry first.');
      // A session and its dependent sets/completion must stay together.
      const all = this.entries(user);
      const related = new Set([head.sessionId]);
      if (head.kind==='plan') {
        for(const {write} of all){
          if((write.kind==='create'||write.kind==='day')&&write.payload.planId===head.sessionId)related.add(write.sessionId);
        }
      }
      const group = all.filter(e=>related.has(e.write.sessionId));
      const storage = this.storage();
      storage.setItem(
        this.key(user) + ':conflicts',
        JSON.stringify([...this.conflicts(user), ...group.map((e) => e.write)]),
      );
      if (group.some((e) => e.legacy))
        storage.setItem(
          this.key(user),
          JSON.stringify(all.filter((e) => e.legacy && !group.includes(e)).map((e) => e.write)),
        );
      for (const e of group) if (!e.legacy) storage.removeItem(e.key);
      this.rejected.delete(user);
    };
    if (typeof navigator !== 'undefined' && navigator.locks)
      await navigator.locks.request(this.key(user), move);
    else if (!this.running.has(user)) move();
    else throw Error('Sync in progress.');
  }
  constructor(private storage: () => Storage = () => localStorage) {}
  private key(user: string) {
    return `fitsim-workout-outbox-v1:${user}`;
  }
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
    return [
      ...legacy.map((write) => ({ key: this.key(user), write, legacy: true })),
      ...keys.sort().flatMap((key) => {
        const value = storage.getItem(key);
        return value ? [{ key, write: JSON.parse(value) as WorkoutWrite }] : [];
      }),
    ];
  }
  add(user: string, write: WorkoutWrite) {
    // A separate key per command avoids lost read/modify/write appends across tabs.
    const key = `${this.key(user)}:item:${Date.now()}:${String(this.sequence++).padStart(8, '0')}:${crypto.randomUUID()}`;
    this.storage().setItem(key, JSON.stringify(write));
  }
  clear(user: string) {
    for (const entry of this.entries(user)) this.storage().removeItem(entry.key);
    this.storage().removeItem(this.key(user));
    this.storage().removeItem(this.key(user) + ':conflicts');
    this.rejected.delete(user);
  }
  // A reconnect can arrive while the last offline fetch is still failing.
  // Joining that old promise alone would consume the only retry signal.
  async flushForSync(user: string, isCurrent: () => boolean): Promise<void> {
    const pending = this.running.get(user);
    if (pending) {
      try {
        await pending;
      } catch (error) {
        // Never retry an explicit server rejection or replay another account.
        if (error instanceof ApiError || !isCurrent()) throw error;
      }
    }
    if (isCurrent() && this.entries(user).length) await this.flush(user, isCurrent);
  }
  flush(user: string, isCurrent: () => boolean): Promise<void> {
    const running = this.running.get(user);
    if (running) return running;
    const drain = async () => {
      while (isCurrent()) {
        const entry = this.entries(user)[0];
        if (!entry) return;
        const next = entry.write;
        this.rejected.delete(user);
        try {
          if (next.kind === 'journal') await apiClient.saveJournal(next.payload, user);
          else if (next.kind === 'abandon')
            await apiClient.abandonSession(next.sessionId, next.payload.durationSeconds, user);
          else if (next.kind === 'activate-plan')
            await apiClient.updateWorkoutPlan(next.payload.planId, { isActive: true }, user);
          else if (next.kind === 'delete-plan') {
            try {
              await apiClient.deleteWorkoutPlan(next.payload.planId, user);
            } catch (error) {
              // A lost acknowledgement may be retried after the plan is already gone.
              if (!(error instanceof ApiError) || error.status !== 404) throw error;
            }
          } else if (next.kind === 'create') await apiClient.createSession(next.payload, user);
          else if (next.kind === 'plan') await apiClient.generateWorkoutPlan(next.payload, user);
          else if (next.kind === 'profile') await apiClient.updateProfile(next.payload, user);
          else if (next.kind === 'schedule')
            await apiClient.reorderSchedule(next.sessionId, next.payload.previousDayIds, next.payload.dayIds, user);
          else if (next.kind === 'day')
            await apiClient.updateWorkoutDay(next.payload.planId, next.payload.day, user);
          else if (next.kind === 'set') await apiClient.addSessionSet(next.sessionId, next.payload, user);
          else if (next.kind === 'pose') await apiClient.savePoseSummary(next.payload, user);
          else if (next.kind === 'measurement')
            await apiClient.addBodyMeasurement(
              next.payload.weightKg,
              next.payload.notes,
              user,
              next.payload.id,
            );
          else await apiClient.completeSession(next.sessionId, next.payload, user);
        } catch (error) {
          if (error instanceof ApiError && [404, 409, 422].includes(error.status))
            this.rejected.set(user, JSON.stringify(entry));
          throw error;
        }
        if (entry.legacy) {
          const queue = JSON.parse(this.storage().getItem(entry.key) ?? '[]') as WorkoutWrite[];
          queue.shift();
          this.storage().setItem(entry.key, JSON.stringify(queue));
        } else this.storage().removeItem(entry.key);
      }
    };
    // Serialize tabs too when Web Locks is available.
    const promise = Promise.resolve()
      .then(() =>
        typeof navigator !== 'undefined' && navigator.locks
          ? navigator.locks.request(this.key(user), drain)
          : drain(),
      )
      .finally(() => this.running.delete(user));
    this.running.set(user, promise);
    return promise;
  }
}
