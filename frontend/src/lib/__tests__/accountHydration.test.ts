import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { createDemoProfile } from '@/data/demoData';

afterEach(() => { vi.restoreAllMocks(); useAppStore.setState(useAppStore.getInitialState()); localStorage.clear(); });

describe('account hydration isolation', () => {
  it('preserves a local account when entering and leaving demo mode', async () => {
    const profile = { ...createDemoProfile(), id: 'saved-account', email: 'saved@example.test', isDemoMode: false };
    vi.spyOn(apiClient, 'getProfile').mockRejectedValue(new Error('offline'));
    vi.spyOn(apiClient, 'getWorkoutPlans').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getWorkoutSessions').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getBodyMeasurements').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getPoseSummaries').mockResolvedValue([]);
    useAppStore.setState({ profile, isAuthenticated: true, isDemoMode: false, coachMessages: [
      { id: 'private-message', role: 'user', content: 'Retain me', createdAt: new Date().toISOString() },
    ] });
    useAppStore.getState().enterDemoMode();
    expect(useAppStore.getState().profile?.id).not.toBe(profile.id);
    useAppStore.getState().loginAccount(profile.email, undefined, profile.id);
    expect(useAppStore.getState().coachMessages[0].id).toBe('private-message');
    await vi.waitFor(() => expect(useAppStore.getState().backendSyncStatus).toBe('offline'));
  });
  it('ignores an old account response after the account changes', async () => {
    const oldProfile = { ...createDemoProfile(), id: 'old', isDemoMode: false };
    const newProfile = { ...oldProfile, id: 'new' };
    let resolve!: (value: typeof oldProfile) => void;
    vi.spyOn(apiClient, 'getProfile').mockReturnValue(new Promise((r) => { resolve = r; }));
    vi.spyOn(apiClient, 'getWorkoutPlans').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getWorkoutSessions').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getBodyMeasurements').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getPoseSummaries').mockResolvedValue([]);
    useAppStore.setState({ profile: oldProfile, isAuthenticated: true, isDemoMode: false });
    const pending = useAppStore.getState().hydrateFromBackend();
    await vi.waitFor(() => expect(apiClient.getProfile).toHaveBeenCalled());
    useAppStore.setState({ profile: newProfile });
    resolve(oldProfile);
    await pending;
    expect(useAppStore.getState().profile?.id).toBe('new');
  });
});
