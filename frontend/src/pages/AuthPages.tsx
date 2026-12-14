import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Primitives';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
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
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setAuthError(null);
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
    <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] px-4 py-10">
      <Card className="w-full max-w-md space-y-6 p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B5F23D] text-[#0B0F14]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold">Welcome back</h1>
            <p className="text-xs text-[#94A3B8]">Sign in to your FitSim AI workspace</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#94A3B8]">Email</label>
            <Input type="email" placeholder="you@example.com" {...register('email')} />
            {errors.email ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>
            ) : null}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#94A3B8]">Password</label>
            <Input type="password" placeholder="••••••••" {...register('password')} />
            {errors.password ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
            ) : null}
          </div>
          {authError ? <p className="text-xs text-[#EF4444]">{authError}</p> : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <div className="space-y-3 border-t border-[#94A3B8]/15 pt-4">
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
          <p className="text-center text-xs text-[#94A3B8]">
            New to FitSim AI?{' '}
            <Link to="/register" className="text-[#B5F23D] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </Card>
    </div>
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
      if (data.session?.access_token) {
        localStorage.setItem('fitsim_access_token', data.session.access_token);
      }
      supaUserId = data.user?.id;
    }
    registerAccount(values.email, values.fullName, supaUserId);
    navigate('/onboarding');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] px-4 py-10">
      <Card className="w-full max-w-md space-y-6 p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B5F23D] text-[#0B0F14]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold">Create FitSim Account</h1>
            <p className="text-xs text-[#94A3B8]">Start personalized 3D training</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#94A3B8]">Full Name</label>
            <Input type="text" placeholder="Jordan Taylor" {...register('fullName')} />
            {errors.fullName ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>
            ) : null}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#94A3B8]">Email</label>
            <Input type="email" placeholder="you@example.com" {...register('email')} />
            {errors.email ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>
            ) : null}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#94A3B8]">Password</label>
            <Input type="password" placeholder="Minimum 6 characters" {...register('password')} />
            {errors.password ? (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
            ) : null}
          </div>
          {authError ? <p className="text-xs text-[#EF4444]">{authError}</p> : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Continue to Onboarding'}
          </Button>
        </form>

        <p className="text-center text-xs text-[#94A3B8]">
          Already registered?{' '}
          <Link to="/login" className="text-[#B5F23D] hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  );
}
