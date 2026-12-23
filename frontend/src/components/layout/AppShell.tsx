import {TrainingReminder} from '@/components/TrainingReminder';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Utensils, Activity, BarChart3, Bot, Box, CalendarDays, Camera, Dumbbell, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Play, Search, Settings, User, X } from 'lucide-react';
import { Brand } from '@/components/ui/Brand';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAppStore } from '@/store/useAppStore';

const GROUPS = [
  { title: 'Your training', items: [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/workout-planner', label: 'Workout Planner', icon: CalendarDays },
    { to: '/nutrition', label: 'Nutrition', icon: Utensils },
    { to: '/progress', label: 'Progress', icon: BarChart3 },
  ]},
  { title: 'Explore & learn', items: [
    { to: '/exercise-library', label: 'Exercises', icon: Dumbbell },
    { to: '/simulation/barbell-squat', label: '3D Studio', icon: Box },
    { to: '/live-trainer', label: 'AI Live Trainer', icon: Camera },
    { to: '/muscle-explorer', label: 'Muscle Explorer', icon: Activity },
    { to: '/ai-coach', label: 'AI Coach', icon: Bot },
  ]},
];
const MOBILE = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/workout-planner', label: 'Plan', icon: CalendarDays },
  { to: '/exercise-library', label: 'Exercises', icon: Dumbbell },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('fitsim-sidebar-collapsed') === 'true'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('fitsim-sidebar-collapsed', String(collapsed)); } catch { /* Navigation still works without storage. */ }
  }, [collapsed]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, isDemoMode, activeWorkout, logout, backendSyncStatus, backendSyncError, hydrateFromBackend } = useAppStore();
  const current = GROUPS.flatMap((g) => g.items).find((i) => location.pathname === i.to)?.label
    ?? (location.pathname.startsWith('/simulation') ? '3D Studio' : location.pathname.startsWith('/exercise/') ? 'Exercise guide' : location.pathname.startsWith('/workout-session') ? 'Active workout' : location.pathname === '/profile' ? 'Profile' : 'Settings');
  useLayoutEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
    document.title = current + ' · FitSim AI';
  }, [location.pathname, current]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open) {
      dialog?.showModal();
      dialog?.querySelector('button')?.focus();
      document.body.style.overflow = 'hidden';
    } else {
      if (dialog?.open) { dialog.close(); menuRef.current?.focus(); }
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const navigation = (
    <>
      <div className="sidebar-brand flex h-24 shrink-0 items-center justify-between px-6">
        <span className="sidebar-label"><Brand to="/dashboard" /></span>
        <Link to="/dashboard" aria-label="FitSim AI home" className="sidebar-mark hidden font-heading text-xl font-bold text-accent">F.</Link>
        <button className="icon-button lg:hidden" aria-label="Close navigation menu" onClick={() => setOpen(false)}><X size={18} /></button>
      </div>
      <nav className="flex-1 overflow-y-auto px-4 pb-5" aria-label={open ? 'Drawer navigation' : 'Main navigation'}>
        {GROUPS.map((group) => (
          <div key={group.title} className="mb-6">
            <p className="sidebar-label eyebrow mb-3 px-3 text-[10px]">{group.title}</p>
            <div className="space-y-1">{group.items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} aria-label={label} title={label} onClick={() => setOpen(false)}
                className={({ isActive }) => 'nav-link ' + (isActive ? 'active' : '')}>
                <Icon size={18} strokeWidth={1.7} className="shrink-0" /><span className="sidebar-label">{label}</span>
              </NavLink>
            ))}</div>
          </div>
        ))}
        {activeWorkout && (
          <Link className="mt-4 flex items-center gap-2 rounded-xl border border-accent/30 p-3 text-sm text-accent"
            aria-label="Resume workout" title="Resume workout" to={'/workout-session/' + activeWorkout.sessionId} onClick={() => setOpen(false)}>
            <Play size={16} className="shrink-0" /><span className="sidebar-label">Resume workout</span>
          </Link>
        )}
      </nav>
      <div className="mx-4 mb-4 border-t border-line pt-3">
        <NavLink to="/settings" aria-label="Settings & privacy" title="Settings & privacy" className="nav-link" onClick={() => setOpen(false)}><Settings size={18} className="shrink-0" /><span className="sidebar-label">Settings & privacy</span></NavLink>
        <button type="button" aria-label="Sign out" title="Sign out" className="nav-link w-full" onClick={() => { logout(); navigate('/login'); }}><LogOut size={18} className="shrink-0" /><span className="sidebar-label">Sign out</span></button>
        <Link to="/profile" aria-label="Your profile" title="Your profile" onClick={() => setOpen(false)} className="sidebar-profile mt-3 flex items-center gap-3 rounded-xl bg-raised p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line font-heading font-semibold">{profile?.fullName?.charAt(0) || 'A'}</span>
          <span className="sidebar-label min-w-0"><span className="block truncate text-sm font-medium">{profile?.fullName || 'Your profile'}</span><span className="block text-xs text-muted capitalize">{profile?.experienceLevel || 'Athlete'}</span></span>
        </Link>
      </div>
    </>
  );
  return (
    <div className="app-workspace min-h-screen bg-canvas" data-sidebar-collapsed={collapsed}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <aside id="desktop-sidebar" className="desktop-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-panel lg:flex">{navigation}</aside>
      <div className="workspace-content min-h-screen">
        <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="icon-button hidden lg:flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="desktop-sidebar" onClick={() => setCollapsed((value) => !value)}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
            <button ref={menuRef} className="icon-button lg:hidden" aria-label="Open navigation menu" aria-controls="workspace-drawer" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={19} /></button>
            <span className="hidden text-sm text-muted sm:inline">Workspace <span className="mx-3 text-line">/</span> <span className="text-ink">{current}</span></span>
            <span className="font-heading font-semibold sm:hidden">FitSim AI</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {isDemoMode ? <span className="rounded-md border border-amber-500/30 px-2 py-1 text-xs text-amber-500">Sample demo</span>
              : backendSyncStatus === 'offline' ? <button type="button" className="text-xs text-muted" title={backendSyncError} onClick={() => void hydrateFromBackend()}>Saved on device · Retry sync</button> : null}
            <Link className="icon-button hidden sm:flex" to="/exercise-library" aria-label="Search exercises"><Search size={18} /></Link>
            <ThemeToggle />
            <Link to="/profile" className="icon-button hidden sm:flex" aria-label="Your profile"><User size={18} /></Link>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1500px] px-4 pb-28 pt-7 sm:px-7 lg:px-9 lg:pb-12">
          <TrainingReminder/>
          <div key={location.pathname.startsWith('/simulation/') ? '/simulation' : location.pathname} className="route-page">{children}</div>
        </main>
      </div>
      <dialog ref={dialogRef} id="workspace-drawer" aria-label="Workspace navigation" onCancel={(event) => { event.preventDefault(); setOpen(false); }}
        onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-black/65">
        <div className="flex h-full w-[min(300px,88vw)] flex-col border-r border-line bg-panel">{open && navigation}</div>
      </dialog>
      <nav aria-label="Mobile bottom navigation" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {MOBILE.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => 'flex min-h-[70px] flex-col items-center justify-center gap-1 text-xs ' + (isActive ? 'text-accent' : 'text-muted')}>
            <Icon size={19} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
