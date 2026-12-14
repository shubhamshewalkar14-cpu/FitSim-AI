import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Box,
  CalendarDays,
  Camera,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAppStore } from '@/store/useAppStore';

const FEATURES = [
  {
    icon: Box,
    title: 'Interactive 3D Simulation Studio',
    description:
      'Inspect articulated 3D exercise demonstrations with phase timelines, joint-angle overlays, target muscle highlights, and 0.25x–2x playback.',
  },
  {
    icon: Camera,
    title: 'Browser-Local AI Live Trainer',
    description:
      'Real-time MediaPipe pose estimation calculates joint angles, counts repetitions with hysteresis FSMs, and keeps webcam video local in your browser.',
  },
  {
    icon: CalendarDays,
    title: 'Explainable Workout Planner',
    description:
      'Deterministic programming tailored to your equipment, experience, schedule, and recovery—fully functional even without external AI keys.',
  },
  {
    icon: Activity,
    title: 'Muscle Explorer & Analytics',
    description:
      'Explore front and rear muscle groups, log workout sets with automatic rest timers, and track real volume, streaks, and personal records.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const enterDemoMode = useAppStore((s) => s.enterDemoMode);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);

  const handleStartDemo = () => {
    enterDemoMode();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#F8FAFC]">
      <header className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B5F23D] text-[#0B0F14]">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="font-heading text-lg font-bold">FitSim AI</span>
        </div>
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <Button size="sm" onClick={() => navigate('/dashboard')}>
              Open Dashboard
            </Button>
          ) : (
            <>
              <Link to="/login" className="text-sm text-[#94A3B8] hover:text-[#F8FAFC]">
                Log in
              </Link>
              <Button size="sm" onClick={() => navigate('/register')}>
                Get Started
              </Button>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-8 sm:pt-16">
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="accent">Intelligent Gym Trainer & 3D Workout Simulator</Badge>
            <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              Master Exercise Form in 3D. Train Live with On-Device Vision.
            </h1>
            <p className="max-w-2xl text-base text-[#94A3B8]">
              FitSim AI pairs an interactive Three.js exercise simulator, deterministic workout programming, local MediaPipe repetition tracking, and a Gemini-powered coach into one focused training workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => navigate('/register')}>
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="secondary" onClick={handleStartDemo}>
                Launch Interactive Demo
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#B5F23D]" />
                19 Exercises Seeded
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#B5F23D]" />
                Webcam Video Stays Local
              </span>
              <span className="flex items-center gap-1.5">
                <Bot className="h-4 w-4 text-[#B5F23D]" />
                Works Offline & With FastAPI
              </span>
            </div>
          </div>

          <Card elevated className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#94A3B8]/15 pb-3">
              <div>
                <p className="text-xs text-[#94A3B8]">Live Platform Preview</p>
                <p className="font-heading text-base font-semibold">Barbell Squat Studio</p>
              </div>
              <Badge variant="accent">3D + Pose FSM</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#0B0F14] p-3">
                <p className="text-[#94A3B8]">Knee Flexion Target</p>
                <p className="mt-1 font-heading text-xl font-bold text-[#B5F23D]">80° – 172°</p>
              </div>
              <div className="rounded-xl bg-[#0B0F14] p-3">
                <p className="text-[#94A3B8]">Primary Muscles</p>
                <p className="mt-1 font-heading text-sm font-semibold text-[#F8FAFC]">
                  Quadriceps, Glutes
                </p>
              </div>
              <div className="rounded-xl bg-[#0B0F14] p-3">
                <p className="text-[#94A3B8]">Camera Presets</p>
                <p className="mt-1 font-medium text-[#F8FAFC]">Front • Side • Rear • 3D</p>
              </div>
              <div className="rounded-xl bg-[#0B0F14] p-3">
                <p className="text-[#94A3B8]">Rep Verification</p>
                <p className="mt-1 font-medium text-[#F8FAFC]">Hysteresis + Confidence</p>
              </div>
            </div>
            <Button className="w-full" variant="outline" onClick={handleStartDemo}>
              Explore 3D Studio in Demo Mode
            </Button>
          </Card>
        </section>

        <section className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B5F23D]/15 text-[#B5F23D]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-heading text-base font-semibold">{f.title}</h2>
                <p className="text-sm text-[#94A3B8]">{f.description}</p>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
