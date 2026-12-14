import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bot,
  Calendar,
  Dumbbell,
  Flame,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Primitives';
import { EXERCISE_MAP } from '@/data/exercises';
import {
  buildWeeklyVolumeSeries,
  calculateSessionVolume,
  computeCurrentStreakDays,
  computeMuscleDistribution,
  derivePersonalRecords,
} from '@/engine/progressAnalytics';
import { useAppStore } from '@/store/useAppStore';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    profile,
    isDemoMode,
    workoutPlans,
    sessions,
    generateAndSavePlan,
    startWorkoutSession,
  } = useAppStore();

  const activePlan = useMemo(
    () => workoutPlans.find((p) => p.isActive) ?? workoutPlans[0],
    [workoutPlans]
  );

  const todayName = DAY_NAMES[new Date().getDay()];
  const todaysPlanDay = useMemo(() => {
    if (!activePlan) return undefined;
    return (
      activePlan.days.find((d) => d.dayName === todayName) ??
      activePlan.days.find((d) => !d.isRestDay)
    );
  }, [activePlan, todayName]);

  const completedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  );

  const totalVolumeKg = useMemo(
    () => completedSessions.reduce((acc, s) => acc + calculateSessionVolume(s), 0),
    [completedSessions]
  );

  const streakDays = useMemo(
    () => computeCurrentStreakDays(completedSessions),
    [completedSessions]
  );

  const personalRecords = useMemo(
    () => derivePersonalRecords(completedSessions).slice(0, 4),
    [completedSessions]
  );

  const muscleDistribution = useMemo(
    () => computeMuscleDistribution(completedSessions).slice(0, 6),
    [completedSessions]
  );

  const weeklySeries = useMemo(
    () => buildWeeklyVolumeSeries(completedSessions, 6),
    [completedSessions]
  );

  const handleStartToday = () => {
    if (!todaysPlanDay || todaysPlanDay.isRestDay) {
      navigate('/workout-planner');
      return;
    }
    const sid = startWorkoutSession(todaysPlanDay, activePlan?.id);
    navigate(`/workout-session/${sid}`);
  };

  return (
    <div className="space-y-6">
      {/* Header Welcome */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl font-bold sm:text-3xl">
              Welcome, {profile?.fullName?.split(' ')[0] ?? 'Athlete'}
            </h1>
            {isDemoMode ? <Badge variant="warning">Sample Demo Data</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            {profile?.fitnessGoal
              ? `Goal: ${profile.fitnessGoal.replace('_', ' ')} • ${profile.experienceLevel}`
              : 'Your deterministic training & simulation hub'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => navigate('/ai-coach')}>
            <Bot className="h-4 w-4 text-[#B5F23D]" />
            Ask AI Coach
          </Button>
          {todaysPlanDay && !todaysPlanDay.isRestDay ? (
            <Button onClick={handleStartToday}>
              <Play className="h-4 w-4 fill-current" />
              Start Today&apos;s Workout
            </Button>
          ) : (
            <Button onClick={() => navigate('/workout-planner')}>
              <Sparkles className="h-4 w-4" />
              Open Planner
            </Button>
          )}
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Completed Workouts</span>
            <Dumbbell className="h-4 w-4 text-[#B5F23D]" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold">{completedSessions.length}</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {isDemoMode ? 'Sample sessions recorded' : 'Recorded from your sessions'}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Current Streak</span>
            <Flame className="h-4 w-4 text-[#B5F23D]" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold">{streakDays} days</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Consecutive active training days</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Training Volume</span>
            <Activity className="h-4 w-4 text-[#B5F23D]" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold">
            {Math.round(totalVolumeKg).toLocaleString()} kg
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Completed reps × external load</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Personal Records</span>
            <Trophy className="h-4 w-4 text-[#B5F23D]" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold">{personalRecords.length}</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Tracked exercises with PRs</p>
        </Card>
      </div>

      {/* Today's Workout + Weekly Calendar */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card elevated className="lg:col-span-7">
          <CardHeader>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#B5F23D]">
                Today&apos;s Session ({todayName})
              </p>
              <CardTitle className="mt-0.5 text-lg">
                {todaysPlanDay ? todaysPlanDay.title : 'No active workout plan'}
              </CardTitle>
            </div>
            {todaysPlanDay ? (
              <Badge variant={todaysPlanDay.isRestDay ? 'outline' : 'accent'}>
                {todaysPlanDay.isRestDay
                  ? 'Rest Day'
                  : `${todaysPlanDay.exercises.length} exercises • ~${todaysPlanDay.estimatedMinutes}m`}
              </Badge>
            ) : null}
          </CardHeader>

          {!activePlan ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" />}
              title="Generate your first personalized plan"
              description="Our deterministic engine builds a safe schedule matched to your equipment and goals."
              action={
                <Button onClick={() => generateAndSavePlan()}>
                  Generate Workout Plan
                </Button>
              }
            />
          ) : todaysPlanDay?.isRestDay ? (
            <div className="space-y-3 rounded-xl bg-[#0B0F14]/70 p-4">
              <p className="text-sm text-[#F8FAFC]">
                Scheduled recovery day. Prioritize sleep, hydration, and light mobility.
              </p>
              <p className="text-xs text-[#94A3B8]">{todaysPlanDay.warmupGuidance}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => navigate('/workout-planner')}>
                  View Full Week
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate('/simulation/barbell-squat')}>
                  Study 3D Form
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                {todaysPlanDay?.exercises.slice(0, 5).map((item) => {
                  const ex = EXERCISE_MAP[item.exerciseId];
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl bg-[#0B0F14]/75 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#F8FAFC]">{ex?.name ?? item.exerciseId}</p>
                        <p className="text-xs text-[#94A3B8]">
                          {item.sets} sets × {item.repRange} reps • Rest {item.restSeconds}s
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/simulation/${item.exerciseId}`)}
                      >
                        3D Sim
                      </Button>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button onClick={handleStartToday}>
                  <Play className="h-4 w-4 fill-current" />
                  Start Workout Session
                </Button>
                <Button variant="secondary" onClick={() => navigate('/workout-planner')}>
                  Customize Plan
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Weekly Calendar */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Weekly Calendar</CardTitle>
            <span className="text-xs text-[#94A3B8]">
              {activePlan ? `${activePlan.daysPerWeek} training days` : 'Unscheduled'}
            </span>
          </CardHeader>
          <div className="grid grid-cols-7 gap-1.5">
            {(activePlan?.days ?? []).map((day) => {
              const isToday = day.dayName === todayName;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => navigate('/workout-planner')}
                  className={`flex flex-col items-center rounded-xl border p-2 text-center transition-colors ${
                    isToday
                      ? 'border-[#B5F23D] bg-[#B5F23D]/15'
                      : 'border-[#94A3B8]/15 bg-[#0B0F14]/70 hover:border-[#94A3B8]/35'
                  }`}
                >
                  <span className="text-[11px] font-medium text-[#94A3B8]">{day.dayName}</span>
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full ${
                      day.isRestDay ? 'bg-[#334155]' : 'bg-[#B5F23D]'
                    }`}
                  />
                  <span className="mt-1 text-[10px] text-[#F8FAFC]">
                    {day.isRestDay ? 'Rest' : `${day.exercises.length} ex`}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-sm font-semibold">Recent Personal Records</h4>
              <button
                type="button"
                onClick={() => navigate('/progress')}
                className="text-xs text-[#B5F23D] hover:underline"
              >
                View all
              </button>
            </div>
            {personalRecords.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Complete weighted sets in Workout Session mode to record personal records.
              </p>
            ) : (
              <div className="space-y-2">
                {personalRecords.map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between rounded-xl bg-[#0B0F14]/70 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#F8FAFC]">{pr.exerciseName}</span>
                    <span className="font-mono text-[#B5F23D]">
                      {pr.bestWeightKg}kg × {pr.bestReps} (e1RM {pr.estimated1RmKg}kg)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Weekly Training Volume (kg)</CardTitle>
              <p className="text-xs text-[#94A3B8]">6-week external load progression</p>
            </div>
          </CardHeader>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklySeries}>
                <defs>
                  <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B5F23D" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#B5F23D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151B23',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="volumeKg"
                  stroke="#B5F23D"
                  strokeWidth={2}
                  fill="url(#volGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Muscle Group Distribution</CardTitle>
              <p className="text-xs text-[#94A3B8]">Completed working sets by primary muscle</p>
            </div>
          </CardHeader>
          {muscleDistribution.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No muscle distribution yet"
              description="Log and complete a workout session to visualize your set balance across muscle groups."
            />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={muscleDistribution}>
                  <XAxis dataKey="muscle" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151B23',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="sets" fill="#B5F23D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
