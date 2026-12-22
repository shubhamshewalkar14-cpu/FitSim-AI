import { afterEach, expect, it, vi } from 'vitest';
const service = vi.hoisted(() => {
  let event = (name: string, id?: string) => {
    void name;
    void id;
  };
  const auth = {
    onAuthStateChange: (fn: (name: string, session: unknown) => void) => {
      event = (name, id) => fn(name, id ? { user: { id } } : null);
    },
    getSession: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  };
  return { auth, emit: (name: string, id?: string) => event(name, id) };
});
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: service.auth }) }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});
it('requires an unconsumed recovery event for the current account', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://tenant.example');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-public-key');
  const { changeRecoveredPassword } = await import('../supabase');
  const { auth, emit } = service;
  auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'a' } } } });
  auth.updateUser.mockResolvedValue({ error: null });
  emit('SIGNED_IN', 'a');
  await expect(changeRecoveredPassword('new-password')).rejects.toThrow('Request a new');
  emit('PASSWORD_RECOVERY', 'b');
  await expect(changeRecoveredPassword('new-password')).rejects.toThrow('Request a new');
  expect(auth.updateUser).not.toHaveBeenCalled();
  emit('PASSWORD_RECOVERY', 'a');
  emit('TOKEN_REFRESHED', 'a');
  await changeRecoveredPassword('new-password');
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  await expect(changeRecoveredPassword('new-password')).rejects.toThrow('Request a new');
  expect(auth.updateUser).toHaveBeenCalledTimes(1);
});
