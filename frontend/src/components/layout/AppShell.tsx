import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bot,
  Box,
  CalendarDays,
  Camera,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  Play,
  Settings,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/workout-planner', label: 'Workout Planner', icon: CalendarDays },
  { to: '/exercise-library', label: 'Exercises', icon: Dumbbell },
  { to: '/simulation/barbell-squat', label: '3D Studio', icon: Box },
  { to: '/live-trainer', label: 'AI Live Trainer', icon: Camera },
  { to: '/muscle-explorer', label: 'Muscle Explorer', icon: Activity },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/ai-coach', label: 'AI Coach', icon: Bot },
];

const MOBILE_NAV_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/workout-planner', label: 'Plan', icon: CalendarDays },
  { to: '/simulation/barbell-squat', label: '3D Sim', icon: Box },
  { to: '/live-trainer', label: 'Trainer', icon: Camera },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { profile, isDemoMode, activeWorkout, logout } = useAppStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#94A3B8]/15 bg-[#151B23]/95 backdrop-blur-md lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-[#94A3B8]/15 px-5">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B5F23D] text-[#0B0F14]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="font-heading text-base font-bold tracking-tight text-[#F8FAFC]">
                FitSim AI
              </span>
              <p className="text-[11px] text-[#94A3B8]">3D Gym Trainer</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#B5F23D]/14 text-[#B5F23D] border border-[#B5F23D]/25'
                      : 'text-[#94A3B8] hover:bg-[#1D2630] hover:text-[#F8FAFC]'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {activeWorkout ? (
            <div className="pt-3">
              <Link
                to={`/workout-session/${activeWorkout.sessionId}`}
                className="flex items-center justify-between rounded-xl border border-[#B5F23D]/40 bg-[#B5F23D]/15 px-3.5 py-2.5 text-xs font-semibold text-[#B5F23D]"
              >
                <span className="flex items-center gap-2">
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Resume Workout
                </span>
                <span>{activeWorkout.loggedSets.length} sets</span>
              </Link>
            </div>
          ) : null}
        </nav>

        <div className="border-t border-[#94A3B8]/15 p-3 space-y-1">
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm transition-colors',
                isActive ? 'bg-[#1D2630] text-[#F8FAFC]' : 'text-[#94A3B8] hover:bg-[#1D2630] hover:text-[#F8FAFC]'
              )
            }
          >
            <User className="h-4 w-4" />
            <span className="truncate">{profile?.fullName ?? 'Profile'}</span>
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm transition-colors',
                isActive ? 'bg-[#1D2630] text-[#F8FAFC]' : 'text-[#94A3B8] hover:bg-[#1D2630] hover:text-[#F8FAFC]'
              )
            }
          >
            <Settings className="h-4 w-4" />
            <span>Settings & Privacy</span>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm text-[#94A3B8] hover:bg-[#1D2630] hover:text-[#EF4444]"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#94A3B8]/15 bg-[#0B0F14]/85 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#1D2630] hover:text-[#F8FAFC] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/dashboard" className="font-heading text-base font-bold lg:hidden">
              FitSim AI
            </Link>
            {isDemoMode ? (
              <Badge variant="warning" className="hidden sm:inline-flex">
                Demo Mode — Sample Data Active
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            {isDemoMode ? (
              <Badge variant="warning" className="sm:hidden">
                Demo
              </Badge>
            ) : null}
            {activeWorkout ? (
              <Button
                size="sm"
                onClick={() => navigate(`/workout-session/${activeWorkout.sessionId}`)}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Active Session
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => navigate('/live-trainer')}>
                <Camera className="h-3.5 w-3.5 text-[#B5F23D]" />
                <span className="hidden sm:inline">Live Trainer</span>
              </Button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 bg-[#151B23] p-4 shadow-xl flex flex-col">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-heading text-lg font-bold text-[#F8FAFC]">FitSim AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#1D2630]"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium',
                        isActive
                          ? 'bg-[#B5F23D]/15 text-[#B5F23D]'
                          : 'text-[#94A3B8] hover:bg-[#1D2630] hover:text-[#F8FAFC]'
                      )
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
              <NavLink
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-[#94A3B8] hover:bg-[#1D2630]"
              >
                <User className="h-4 w-4" />
                Profile
              </NavLink>
              <NavLink
                to="/settings"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-[#94A3B8] hover:bg-[#1D2630]"
              >
                <Settings className="h-4 w-4" />
                Settings
              </NavLink>
            </div>
            <Button variant="outline" onClick={handleLogout} className="mt-4 w-full">
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 flex h-16 items-center justify-around border-t border-[#94A3B8]/15 bg-[#151B23]/95 backdrop-blur-md lg:hidden"
        aria-label="Mobile bottom navigation"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium',
                  isActive ? 'text-[#B5F23D]' : 'text-[#94A3B8]'
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
