import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { CalendarDays, Dumbbell, Leaf, Play, Plus, TrendingUp, Box } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { buildWeeklyVolumeSeries, calculateSessionVolume } from '@/engine/progressAnalytics';
import { useAppStore } from '@/store/useAppStore';
import { summarizeTrainingWeek } from '@/engine/dashboardSummary';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function DashboardPage() {
  const navigate = useNavigate();
  const { profile, workoutPlans, sessions, activeWorkout, startWorkoutSession, startQuickWorkoutSession } = useAppStore();
  const plan = workoutPlans.find((p) => p.isActive) ?? workoutPlans[0];
  const now = new Date();
  const today = DAYS[(now.getDay() + 6) % 7];
  const day = plan?.days.find((d) => d.dayName === today);
  const completed = sessions.filter((s) => s.status === 'completed');
  const week = summarizeTrainingWeek(sessions, now);
  const weeklyTarget = plan?.daysPerWeek ?? profile?.preferredDays.length ?? 0;
  const recent = [...completed].sort((a, b) => (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)).slice(0, 3);
  const weekly = buildWeeklyVolumeSeries(completed, 6);
  const recommended = (day && !day.isRestDay ? day.exercises.map((e) => EXERCISE_MAP[e.exerciseId]).filter(Boolean) : EXERCISES.filter((e) =>
    e.difficulty === (profile?.experienceLevel ?? 'beginner') && e.equipment.every((eq) => profile?.availableEquipment.includes(eq))
  )).slice(0, 3);
  const start = () => {
    if (activeWorkout) { navigate('/workout-session/' + activeWorkout.sessionId); return; }
    if (day && !day.isRestDay) navigate('/workout-session/' + startWorkoutSession(day, plan?.id));
    else navigate('/workout-planner');
  };
  const quickStart = () => {
    if (activeWorkout) { navigate('/workout-session/' + activeWorkout.sessionId); return; }
    const ids = recommended.map((e) => e.id);
    if (!ids.length) { navigate('/exercise-library'); return; }
    navigate('/workout-session/' + startQuickWorkoutSession('Quick workout', ids));
  };
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow mb-2">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p><h1 className="page-heading">Welcome, {profile?.fullName?.split(' ')[0] || 'Athlete'}</h1><p className="page-intro">Make time for a stronger you.</p></div>
        <Button variant="secondary" onClick={quickStart}><Plus size={17} />{activeWorkout ? 'Resume workout' : 'Quick start workout'}</Button>
      </div>

      <section aria-label="This week's training statistics" className="overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 className="eyebrow">This week</h2><span className="text-xs text-muted">Monday–Sunday · Completed workouts only</span>
        </div>
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Sessions completed', value: week.sessions, detail: `${week.trainingDays} active ${week.trainingDays === 1 ? 'day' : 'days'}` },
            { label: 'Training time', value: `${week.minutes} min`, detail: 'Logged session duration' },
            { label: 'Working sets', value: week.sets, detail: 'Includes bodyweight & holds' },
            { label: 'External volume', value: `${Math.round(week.volumeKg).toLocaleString()} kg`, detail: 'Repetitions × external load' },
          ].map(({ label, value, detail }) => <div key={label} className="min-w-0 border-line px-5 py-5 even:border-l lg:[&:not(:first-child)]:border-l">
            <dt className="text-xs text-muted">{label}</dt><dd className="mt-2 font-heading text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</dd><dd className="mt-1 text-xs text-muted">{detail}</dd>
          </div>)}
        </dl>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
        <section className="photo-panel flex min-h-[290px] items-end p-6 sm:p-8">
          <img src={day?.isRestDay ? '/images/training.jpg' : '/images/strength.jpg'} alt="" className="object-[60%_50%]" />
          <div className="max-w-sm"><p className="mb-3 text-xs font-semibold uppercase tracking-[.16em] text-accent">Today's workout</p>
            <h2 className="text-2xl font-semibold leading-tight sm:text-3xl">{day?.isRestDay ? 'Recovery is part of the plan.' : day?.title || 'Your next chapter starts here.'}</h2>
            <p className="mb-6 mt-3 text-sm leading-relaxed text-zinc-300">{day ? day.isRestDay ? 'Give yourself room to recover. Your next session will be waiting.' : day.exercises.length + ' exercises · About ' + day.estimatedMinutes + ' minutes' : 'Create a training plan built around your goals and your week.'}</p>
            <Button onClick={start}>{day && !day.isRestDay || activeWorkout ? <Play size={16} fill="currentColor" /> : <CalendarDays size={16} />}{activeWorkout ? 'Resume your session' : day?.isRestDay ? 'View your schedule' : day ? 'Start workout' : 'Build your plan'}</Button>
          </div>
        </section>
        <Card className="flex flex-col">
          <div className="flex items-center justify-between"><p className="eyebrow">Current program</p><Dumbbell size={19} className="text-accent" /></div>
          <h2 className="mt-5 text-xl font-semibold">{plan?.name || 'Find your rhythm'}</h2>
          {weeklyTarget > 0 && <div className="mt-4">
            <div className="mb-2 flex justify-between gap-2 text-xs"><span className="text-muted">Weekly training days</span><span>{week.trainingDays} / {weeklyTarget}</span></div>
            <progress aria-label="Weekly training days" max={weeklyTarget} value={Math.min(week.trainingDays, weeklyTarget)} className="training-progress h-1.5 w-full" />
            <p className="mt-2 text-xs text-muted">Rest days count toward a balanced routine—not a broken streak.</p>
          </div>}
          <p className="mt-2 text-sm leading-relaxed text-muted">{plan ? plan.experienceLevel.charAt(0).toUpperCase() + plan.experienceLevel.slice(1) + ' · ' + plan.goal.replaceAll('_', ' ') : 'Choose a structure that fits your experience, equipment, and time.'}</p>
          {plan && <div className="my-5 flex gap-7 border-y border-line py-4"><div><p className="font-heading text-xl font-semibold">{plan.daysPerWeek}</p><p className="text-xs text-muted">training days / week</p></div><div><p className="font-heading text-xl font-semibold">{plan.days.filter((d) => d.isRestDay).length}</p><p className="text-xs text-muted">recovery days</p></div></div>}
          <Link to="/programs" className="section-link mt-auto pt-4">{plan ? 'Manage training programs' : 'Explore training programs'}</Link>
        </Card>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="section-heading">Your week, in balance</h2><Link to="/workout-planner" className="section-link">Edit schedule</Link></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {DAYS.map((name) => {
            const scheduled = plan?.days.find((d) => d.dayName === name);
            const isToday = name === today;
            return <Link key={name} to="/workout-planner" className={'min-w-0 rounded-xl border p-4 transition-colors hover:border-accent/50 ' + (isToday ? 'border-accent/60 bg-accent/5' : 'border-line bg-panel')}>
              <div className="flex items-center justify-between gap-2"><span className={'text-sm font-medium ' + (isToday ? 'text-accent' : 'text-muted')}>{name}</span>{isToday && <span className="text-[10px] text-accent">TODAY</span>}</div>
              {scheduled?.isRestDay ? <Leaf size={20} className="my-4 text-muted" /> : <Dumbbell size={20} className={'my-4 ' + (scheduled ? 'text-accent' : 'text-muted')} />}
              <p className="truncate text-xs font-medium" title={scheduled?.title}>{scheduled ? scheduled.isRestDay ? 'Recovery' : scheduled.title : 'Unscheduled'}</p>
              <p className="mt-1 text-xs text-muted">{scheduled ? scheduled.isRestDay ? 'Rest & recharge' : scheduled.estimatedMinutes + ' min' : 'Set your plan'}</p>
            </Link>;
          })}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="section-heading">Training volume</h2><p className="mt-1 text-xs text-muted">External load · last 6 weeks</p></div><Link to="/progress" className="section-link">View progress</Link></div>
          {completed.length ? <div className="mt-5 h-48" role="img" aria-label={'Weekly external training volume: ' + weekly.map((w) => w.label + ' ' + w.volumeKg + ' kg').join(', ')}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={weekly} barSize={28}><XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={12} /><Tooltip cursor={{ fill: 'rgb(var(--raised))' }} formatter={(value: number) => [value.toLocaleString() + ' kg', 'Volume']} /><Bar dataKey="volumeKg" fill="#C6F432" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
          </div> : <div className="flex min-h-52 flex-col items-center justify-center text-center"><TrendingUp size={28} className="mb-4 text-muted" /><h3 className="font-medium">Your progress starts with one session.</h3><p className="mt-2 max-w-xs text-sm text-muted">Complete a workout to see your training history here. Nothing is estimated or filled in for you.</p></div>}
        </Card>
        <Card><h2 className="section-heading">Recent performance</h2>{recent.length ? <div className="mt-4 divide-y divide-line">{recent.map((session) => <Link key={session.id} to="/progress" className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate text-sm font-medium">{session.title}</p><p className="mt-1 text-xs text-muted">{new Date(session.completedAt ?? session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {session.sets.length} sets</p></div><span className="shrink-0 text-sm tabular-nums">{Math.round(calculateSessionVolume(session)).toLocaleString()} <span className="text-xs text-muted">kg</span></span></Link>)}</div> : <div className="mt-7"><p className="text-sm leading-relaxed text-muted">No completed workouts yet. Your logged sets and session totals will appear here.</p><Button variant="outline" className="mt-5" onClick={quickStart}>Start your first session</Button></div>}</Card>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="section-heading">Get familiar with your next moves</h2><p className="mt-1 text-xs text-muted">{day && !day.isRestDay ? 'From your scheduled session' : 'Matched to your level and equipment'}</p></div><Link to="/exercise-library" className="section-link">Browse exercises</Link></div>
        {recommended.length ? <div className="grid gap-3 md:grid-cols-3">{recommended.map((exercise) => <Link key={exercise.id} to={'/exercise/' + exercise.id} className="flex items-center gap-4 rounded-xl border border-line bg-panel p-5 transition-colors hover:border-accent/50"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-raised text-accent"><Box size={23} strokeWidth={1.3} /></span><span className="min-w-0"><span className="block truncate text-sm font-semibold">{exercise.name}</span><span className="mt-1 block text-xs capitalize text-muted">{exercise.primaryMuscles.slice(0, 2).join(' · ')}</span></span></Link>)}</div> : <p className="rounded-xl border border-line p-5 text-sm text-muted">No matching exercises yet. Update your equipment in your profile or browse the library.</p>}
      </section>
    </div>
  );
}
