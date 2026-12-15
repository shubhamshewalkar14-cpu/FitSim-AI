import { beforeEach, expect, it, vi } from 'vitest';
import { apiClient } from '../api';
import { WorkoutOutbox } from '../workoutOutbox';

vi.mock('../api', () => ({ apiClient: { createSession: vi.fn(), addSessionSet: vi.fn(), completeSession: vi.fn() } }));
beforeEach(() => { localStorage.clear(); vi.resetAllMocks(); });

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
