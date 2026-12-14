import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { AppShell } from '@/components/layout/AppShell';
import { Skeleton } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';

const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('@/pages/AuthPages').then((m) => ({ default: m.RegisterPage }))
);
const OnboardingPage = lazy(() =>
  import('@/pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const WorkoutPlannerPage = lazy(() =>
  import('@/pages/WorkoutPlannerPage').then((m) => ({ default: m.WorkoutPlannerPage }))
);
const ExerciseLibraryPage = lazy(() =>
  import('@/pages/ExerciseLibraryPage').then((m) => ({ default: m.ExerciseLibraryPage }))
);
const ExerciseDetailPage = lazy(() =>
  import('@/pages/ExerciseDetailPage').then((m) => ({ default: m.ExerciseDetailPage }))
);
const SimulationStudioPage = lazy(() =>
  import('@/pages/SimulationStudioPage').then((m) => ({ default: m.SimulationStudioPage }))
);
const LiveTrainerPage = lazy(() =>
  import('@/pages/LiveTrainerPage').then((m) => ({ default: m.LiveTrainerPage }))
);
const WorkoutSessionPage = lazy(() =>
  import('@/pages/WorkoutSessionPage').then((m) => ({ default: m.WorkoutSessionPage }))
);
const MuscleExplorerPage = lazy(() =>
  import('@/pages/MuscleExplorerPage').then((m) => ({ default: m.MuscleExplorerPage }))
);
const ProgressPage = lazy(() =>
  import('@/pages/ProgressPage').then((m) => ({ default: m.ProgressPage }))
);
const AiCoachPage = lazy(() =>
  import('@/pages/AiCoachPage').then((m) => ({ default: m.AiCoachPage }))
);
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

function PageLoadingFallback() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function ProtectedRoute({ requireOnboarding = true }: { requireOnboarding?: boolean }) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const onboardingCompleted = useAppStore((s) => s.profile?.onboardingCompleted);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (requireOnboarding && !onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Outlet />;
}

function AppLayoutRoute() {
  return (
    <AppShell>
      <Suspense fallback={<PageLoadingFallback />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

export function App() {
  const reducedMotionOverride = useAppStore((s) => s.reducedMotionOverride);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={reducedMotionOverride ? 'always' : 'user'}>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route element={<ProtectedRoute requireOnboarding={false} />}>
                <Route path="/onboarding" element={<OnboardingPage />} />
              </Route>

              <Route element={<ProtectedRoute requireOnboarding />}>
                <Route element={<AppLayoutRoute />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/workout-planner" element={<WorkoutPlannerPage />} />
                  <Route path="/exercise-library" element={<ExerciseLibraryPage />} />
                  <Route path="/exercise/:id" element={<ExerciseDetailPage />} />
                  <Route path="/simulation/:id" element={<SimulationStudioPage />} />
                  <Route path="/live-trainer" element={<LiveTrainerPage />} />
                  <Route path="/workout-session/:id" element={<WorkoutSessionPage />} />
                  <Route path="/muscle-explorer" element={<MuscleExplorerPage />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route path="/ai-coach" element={<AiCoachPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}

export default App;
