import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

// Capture the recovery event before the lazy route loads, never store its token.
let recoveryUser: string | undefined;
supabase?.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') recoveryUser = session?.user.id;
  else if (!session || session.user.id !== recoveryUser) recoveryUser = undefined;
});
export async function changeRecoveredPassword(password: string) {
  if (!supabase) throw Error('Account recovery is not configured.');
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.id !== recoveryUser)
    throw Error('Request a new recovery link and open it in this browser.');
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  recoveryUser = undefined;
  await supabase.auth.signOut({ scope: 'local' });
}
