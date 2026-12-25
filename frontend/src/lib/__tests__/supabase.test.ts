import { afterEach, describe, expect, it, vi } from 'vitest';

describe('Supabase recovery helper', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('rejects password recovery when Supabase env vars are missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    const mod = await import('@/lib/supabase');
    expect(mod.isSupabaseConfigured).toBe(false);
    await expect(mod.changeRecoveredPassword('NewPassword123!')).rejects.toThrow(
      'Account recovery is not configured.',
    );
  });

  it('requires an active PASSWORD_RECOVERY event for the signed-in user before updating password', async () => {
    let authCallback: ((event: string, session: { user: { id: string } } | null) => void) | undefined;
    const getSession = vi.fn().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } });
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const signOut = vi.fn().mockResolvedValue({ error: null });

    vi.doMock('@supabase/supabase-js', () => ({
      createClient: () => ({
        auth: {
          onAuthStateChange: (cb: typeof authCallback) => {
            authCallback = cb;
            return { data: { subscription: { unsubscribe: vi.fn() } } };
          },
          getSession,
          updateUser,
          signOut,
        },
      }),
    }));

    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-public-test-key');

    const mod = await import('@/lib/supabase');
    expect(mod.isSupabaseConfigured).toBe(true);

    // Without PASSWORD_RECOVERY event, password update must be blocked
    await expect(mod.changeRecoveredPassword('NewPassword123!')).rejects.toThrow(
      'Request a new recovery link and open it in this browser.',
    );
    expect(updateUser).not.toHaveBeenCalled();

    // After PASSWORD_RECOVERY for matching user, updateUser + local signOut run cleanly
    authCallback?.('PASSWORD_RECOVERY', { user: { id: 'user-1' } });
    await mod.changeRecoveredPassword('NewPassword123!');
    expect(updateUser).toHaveBeenCalledWith({ password: 'NewPassword123!' });
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
