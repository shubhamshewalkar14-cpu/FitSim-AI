import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Input } from '@/components/ui/Primitives';
import { changeRecoveredPassword, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Enter your name (at least 2 characters)'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { loginAccount, enterDemoMode, profile } = useAppStore();
  const [authError, setAuthError] = useState<string | null>(null);
  const {
    getValues,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const [recovery, setRecovery] = useState('');
  const [sending, setSending] = useState(false);
  async function recover() {
    if (!supabase || sending) return;
    const email = getValues('email').trim();
    if (!z.string().email().safeParse(email).success) {
      setRecovery('Enter your email above first.');
      return;
    }
    setSending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + '/reset-password',
      });
      setRecovery(
        error
          ? 'Unable to request recovery. Try again later.'
          : 'If the account exists, check your email for a recovery link.',
      );
    } catch {
      setRecovery('Could not reach sign-in services.');
    } finally {
      setSending(false);
    }
  }
  const onSubmit = async (values: LoginValues) => {
    setAuthError(null);
    if (!isSupabaseConfigured && !import.meta.env.DEV) {
      setAuthError('Account sign-in is not configured. Demo mode is available below.');
      return;
    }
    let supaUserId: string | undefined;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });
      if (error) {
        setAuthError(error.message);
        return;
      }
      if (data.session?.access_token) {
        localStorage.setItem('fitsim_access_token', data.session.access_token);
      }
      supaUserId = data.user?.id;
    }
    loginAccount(values.email, undefined, supaUserId);
    const nextProfile = useAppStore.getState().profile;
    navigate(nextProfile?.onboardingCompleted || profile?.onboardingCompleted ? '/dashboard' : '/onboarding');
  };

  return (
    <AuthLayout>
      <div className="w-full max-w-sm space-y-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-canvas">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-semibold">Welcome back</h1>
            <p className="text-xs text-muted">Your next session is waiting.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="form-section">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-muted">
              Email
            </label>
            <Input
              type="email"
              placeholder="you@example.com"
              id="email"
              autoComplete="email"
              {...register('email')}
            />
            {errors.email ? <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p> : null}
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-muted">
              Password
            </label>
            <Input
              type="password"
              placeholder="••••••••"
              id="password"
              autoComplete="current-password"
              {...register('password')}
            />
            {errors.password ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
            ) : null}
          </div>
          {supabase && (
            <button
              type="button"
              className="text-sm text-accent"
              disabled={sending}
              onClick={() => void recover()}
            >
              Forgot password?
            </button>
          )}
          {recovery && <p role="status">{recovery}</p>}
          {authError ? (
            <p role="alert" className="text-xs text-[#EF4444]">
              {authError}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <div className="space-y-3 border-t border-line pt-4">
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              enterDemoMode();
              navigate('/dashboard');
            }}
          >
            Continue in Demo Mode (Sample Data)
          </Button>
          <p className="text-center text-xs text-muted">
            New to FitSim AI?{' '}
            <Link to="/register" className="text-accent hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { registerAccount } = useAppStore();
  const [authError, setAuthError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterValues) => {
    setAuthError(null);
    if (!isSupabaseConfigured && !import.meta.env.DEV) {
      setAuthError('Account registration is not configured. Please use Demo Mode.');
      return;
    }
    let supaUserId: string | undefined;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: { data: { full_name: values.fullName } },
      });
      if (error) {
        setAuthError(error.message);
        return;
      }
      if (!data.session) {
        setAuthError('Check your email to confirm your account, then return to sign in.');
        return;
      }
      if (data.session?.access_token) {
        localStorage.setItem('fitsim_access_token', data.session.access_token);
      }
      supaUserId = data.user?.id;
    }
    registerAccount(values.email, values.fullName, supaUserId);
    navigate('/onboarding');
  };

  return (
    <AuthLayout>
      <div className="w-full max-w-sm space-y-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-canvas">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-semibold">Make room for progress</h1>
            <p className="text-xs text-muted">Create your account. Build your routine.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="form-section">
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-muted">
              Full Name
            </label>
            <Input
              type="text"
              placeholder="Jordan Taylor"
              id="fullName"
              autoComplete="name"
              {...register('fullName')}
            />
            {errors.fullName ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-muted">
              Email
            </label>
            <Input
              type="email"
              placeholder="you@example.com"
              id="email"
              autoComplete="email"
              {...register('email')}
            />
            {errors.email ? <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p> : null}
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-muted">
              Password
            </label>
            <Input
              type="password"
              placeholder="Minimum 6 characters"
              id="password"
              autoComplete="new-password"
              {...register('password')}
            />
            {errors.password ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
            ) : null}
          </div>
          {authError ? (
            <p role="alert" className="text-xs text-[#EF4444]">
              {authError}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Continue to Onboarding'}
          </Button>
        </form>

        <p className="text-center text-xs text-muted">
          Already registered?{' '}
          <Link to="/login" className="text-accent hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export function ResetPage() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  return (
    <AuthLayout>
      <form
        className="form-section w-full max-w-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          const password = String(data.get('password'));
          if (password !== data.get('confirm')) {
            setMessage('Passwords must match.');
            return;
          }
          setBusy(true);
          try {
            await changeRecoveredPassword(password);
            navigate('/login', { replace: true });
          } catch (err) {
            setMessage(err instanceof Error ? err.message : 'Request a new recovery link.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="page-heading">Reset password</h1>
        <label>
          New password
          <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label>
          Repeat password
          <Input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        {message && <p role="alert">{message}</p>}
        <Button type="submit" disabled={busy || !supabase}>
          Update password
        </Button>
        <Link to="/login">Return to sign in</Link>
      </form>
    </AuthLayout>
  );
}
