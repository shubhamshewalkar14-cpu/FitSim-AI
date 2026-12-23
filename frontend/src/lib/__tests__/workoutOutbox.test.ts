import { beforeEach, expect, it, vi } from 'vitest';
import { apiClient, ApiError } from '../api';
import { WorkoutOutbox } from '../workoutOutbox';

vi.mock('../api', async (importOriginal) => ({ ...(await importOriginal<typeof import('../api')>()),
  apiClient: { createSession: vi.fn(), addSessionSet: vi.fn(), completeSession: vi.fn(), updateWorkoutPlan: vi.fn(), deleteWorkoutPlan: vi.fn() } }));
beforeEach(() => { localStorage.clear(); vi.resetAllMocks(); });

it('coalesces reconnect signals received while an offline request is still failing', async () => {
  const box = new WorkoutOutbox();
  box.add('alice', { kind: 'complete', sessionId: 's', payload: { durationSeconds: 80 } });
  vi.mocked(apiClient.completeSession).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const original = box.flush('alice', () => true);
  const first = box.flushForSync('alice', () => true);
  const second = box.flushForSync('alice', () => true);
  await expect(original).rejects.toThrow('Failed to fetch');
  await Promise.all([first, second]);
  expect(apiClient.completeSession).toHaveBeenCalledTimes(2);
  expect(box.read('alice')).toHaveLength(0);
});

it('does not repeat a rejected command or retry after changing accounts', async () => {
  for (const error of [new ApiError('conflict', 409), new TypeError('offline')]) {
    localStorage.clear();
    const send = vi.mocked(apiClient.completeSession).mockReset().mockRejectedValueOnce(error);
    const box = new WorkoutOutbox();
    box.add('alice', { kind: 'complete', sessionId: 's', payload: { durationSeconds: 80 } });
    const original = box.flush('alice', () => true);
    const reconnect = box.flushForSync('alice', () => error instanceof ApiError);
    await expect(original).rejects.toBe(error);
    await expect(reconnect).rejects.toBe(error);
    expect(send).toHaveBeenCalledTimes(1);
    expect(box.read('alice')).toHaveLength(1);
  }
});

it('retains failed work across reload and replays create, set, complete in order', async () => {
  const box = new WorkoutOutbox();
  box.add('alice', { kind: 'create', sessionId: 's', payload: { id: 's', title: 'Training' } });
  box.add('alice', { kind: 'set', sessionId: 's', payload: { id: 'set', exerciseId: 'push-up', setNumber: 1, reps: 10, weightKg: 0, trackingSource: 'manual' } });
  box.add('alice', { kind: 'complete', sessionId: 's', payload: { durationSeconds: 80 } });
  vi.mocked(apiClient.createSession).mockRejectedValueOnce(new Error('offline'));
  await expect(box.flush('alice', () => true)).rejects.toThrow('offline');
  expect(box.read('alice')).toHaveLength(3);
  const reloaded = new WorkoutOutbox();
  await reloaded.flush('alice', () => true);
  expect(reloaded.read('alice')).toEqual([]);
  expect(apiClient.addSessionSet).toHaveBeenCalledWith('s', expect.objectContaining({ id: 'set' }), 'alice');
  expect(vi.mocked(apiClient.addSessionSet).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(apiClient.completeSession).mock.invocationCallOrder[0]);
});

it('does not replay another account while signed out or switched', async () => {
  const box = new WorkoutOutbox();
  box.add('alice', { kind: 'create', sessionId: 's', payload: { id: 's', title: 'Private' } });
  await box.flush('alice', () => false);
  expect(apiClient.createSession).not.toHaveBeenCalled();
  expect(box.read('alice')).toHaveLength(1);
  expect(box.read('bob')).toEqual([]);
});

it('retries plan activation/deletion across reload; an acknowledged-late deletion is idempotent', async () => {
  const box = new WorkoutOutbox();
  box.add('alice', { kind: 'activate-plan', sessionId: 'p', payload: { planId: 'p' } });
  box.add('alice', { kind: 'delete-plan', sessionId: 'p', payload: { planId: 'p' } });
  vi.mocked(apiClient.updateWorkoutPlan).mockRejectedValueOnce(new Error('offline'));
  await expect(box.flush('alice', () => true)).rejects.toThrow('offline');
  expect(box.read('alice')).toHaveLength(2);
  vi.mocked(apiClient.deleteWorkoutPlan).mockRejectedValueOnce(new ApiError('Already deleted', 404));
  const reloaded = new WorkoutOutbox();
  await reloaded.flush('alice', () => true);
  expect(reloaded.read('alice')).toEqual([]);
  expect(apiClient.updateWorkoutPlan).toHaveBeenLastCalledWith('p', { isActive: true }, 'alice');
});

it('never drops a deletion rejected for authentication or conflict', async () => {
  const box = new WorkoutOutbox();
  box.add('alice', { kind: 'delete-plan', sessionId: 'p', payload: { planId: 'p' } });
  vi.mocked(apiClient.deleteWorkoutPlan).mockRejectedValue(new ApiError('Sign in', 401));
  await expect(box.flush('alice', () => true)).rejects.toThrow('Sign in');
  expect(box.read('alice')).toHaveLength(1);
});

it('only archives a confirmed rejected head with its own dependent writes',async()=>{
  const box=new WorkoutOutbox();
  const first={kind:'create' as const,sessionId:'s',payload:{id:'s',title:'Workout'}};
  box.add('a',first);
  box.add('a',{kind:'complete',sessionId:'s',payload:{durationSeconds:30}});
  box.add('a',{...first,sessionId:'other',payload:{...first.payload,id:'other'}});
  vi.mocked(apiClient.createSession).mockRejectedValueOnce(new ApiError('conflict',409));
  await expect(box.flush('a',()=>true)).rejects.toThrow();
  await expect(box.archiveConflict('a',first,()=>false)).rejects.toThrow();
  expect(box.read('a')).toHaveLength(3);
  await box.archiveConflict('a',first,()=>true);
  expect(box.read('a').map(w=>w.sessionId)).toEqual(['other']);
  expect(new WorkoutOutbox().conflicts('a').map(w=>w.kind)).toEqual(['create','complete']);
  expect(box.conflicts('b')).toEqual([]);
  box.clear('a');
  expect(box.conflicts('a')).toEqual([]);
});
