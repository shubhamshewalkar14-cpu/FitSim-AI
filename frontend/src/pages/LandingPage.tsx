import { Link, useNavigate } from 'react-router-dom';
import { Box, CalendarDays, Camera, ChartNoAxesCombined, Check, Play } from 'lucide-react';
import { Brand } from '@/components/ui/Brand';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Button } from '@/components/ui/Button';
import { useAppStore } from '@/store/useAppStore';

export function LandingPage() {
  const navigate = useNavigate();
  const { enterDemoMode, isAuthenticated } = useAppStore();
  const demo = () => { enterDemoMode(); navigate('/dashboard'); };
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex min-h-24 max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-9">
        <Brand />
        <nav aria-label="Website navigation" className="hidden items-center gap-8 text-sm text-muted md:flex">
          <a href="#training" className="hover:text-ink">The experience</a>
          <a href="#features" className="hover:text-ink">Training tools</a>
          <a href="#start" className="hover:text-ink">Get started</a>
        </nav>
        <div className="flex items-center gap-3"><ThemeToggle /><Link to={isAuthenticated ? '/dashboard' : '/login'} className="text-sm font-medium">{isAuthenticated ? 'Dashboard' : 'Log in'}</Link></div>
      </header>
      <main>
        <section className="mx-auto grid max-w-[1320px] items-center gap-10 px-5 pb-16 pt-7 sm:px-9 lg:grid-cols-2 lg:gap-16 lg:pb-24">
          <div>
            <p className="eyebrow mb-6">Built for your next personal best</p>
            <h1 className="max-w-xl font-heading text-[40px] font-semibold leading-[1.08] tracking-[-.055em] sm:text-[56px]">More intention.<br />Every session.</h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted">A clear plan. A better understanding of every movement. A place to see how far you've come.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Button size="lg" onClick={() => navigate('/register')}>Build my training plan</Button><Button size="lg" variant="outline" onClick={demo}><Play size={16} />Launch Interactive Demo</Button></div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted"><span className="flex items-center gap-2"><Check size={14} />Your equipment. Your schedule.</span><span className="flex items-center gap-2"><Check size={14} />No wearable needed</span></div>
          </div>
          <div className="relative">
            <img src="/images/strength.jpg" alt="Athlete preparing a barbell on a gym floor" className="h-[380px] w-full rounded-2xl object-cover sm:h-[480px]" />
            <div className="absolute bottom-5 left-5 right-5 flex items-center gap-4 rounded-xl border border-white/20 bg-zinc-950/90 p-4 text-white backdrop-blur-lg">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-zinc-950"><CalendarDays size={21} /></span>
              <div><p className="text-sm font-semibold">Show up with a plan.</p><p className="mt-1 text-xs text-zinc-400">Make the next rep count.</p></div>
            </div>
          </div>
        </section>
        <section id="features" className="border-y border-line bg-panel">
          <div className="mx-auto grid max-w-[1320px] gap-8 px-5 py-10 sm:grid-cols-2 sm:px-9 lg:grid-cols-4">
            {[
              { icon: CalendarDays, title: 'Training that fits', text: 'Build a weekly plan around your goals, experience, and available equipment.' },
              { icon: Box, title: 'Understand the movement', text: 'Explore exercise guides and illustrative 3D demonstrations from every angle.' },
              { icon: Camera, title: 'Train with feedback', text: 'Use your camera for rep counting. Your video stays in your browser.' },
              { icon: ChartNoAxesCombined, title: 'Progress, not guesswork', text: 'Track your working sets, training volume, and personal records.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title}><Icon className="mb-4 text-accent" size={23} strokeWidth={1.5} /><h2 className="text-base font-semibold">{title}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{text}</p></div>
            ))}
          </div>
        </section>
        <section id="training" className="mx-auto grid max-w-[1320px] gap-10 px-5 py-16 sm:px-9 lg:grid-cols-2 lg:items-center lg:gap-20">
          <img src="/images/training.jpg" alt="Athletes training together in a gym" loading="lazy" className="h-80 w-full rounded-2xl object-cover" />
          <div><p className="eyebrow">A little structure goes a long way</p><h2 className="mt-4 text-3xl font-semibold leading-tight">Your training.<br />All in one place.</h2><p className="mt-5 max-w-md text-sm leading-relaxed text-muted">From your first workout to a consistent routine, keep your plan, exercise guidance, and training history together. Recovery days belong in the plan, too.</p><Button variant="outline" className="mt-6" onClick={demo}>Explore the workspace</Button></div>
        </section>
        <section id="start" className="mx-auto mb-16 max-w-[1248px] border-t border-line px-5 pt-12 text-center">
          <h2 className="text-3xl font-semibold">Start where you are.</h2><p className="mt-3 text-muted">Tell us your goals. We'll help you build the routine.</p><Button size="lg" className="mt-6" onClick={() => navigate('/register')}>Create your account</Button>
        </section>
      </main>
      <footer className="border-t border-line px-5 py-7"><div className="mx-auto flex max-w-[1248px] flex-wrap items-center justify-between gap-4"><Brand /><p className="text-xs text-muted">Train with intention. Progress at your pace.</p><Link to="/login" className="section-link">Member login</Link></div></footer>
    </div>
  );
}
