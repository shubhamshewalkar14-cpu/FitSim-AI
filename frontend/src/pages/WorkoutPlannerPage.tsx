import { useDeviceData } from '@/lib/useDeviceData';
import { useReadiness } from '@/lib/useReadiness';
import { adjustDay, swapOptions, weeks, type Readiness } from '@/engine/program';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Play, RefreshCw, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState, Input, Select } from '@/components/ui/Primitives';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { useAppStore } from '@/store/useAppStore';
import type { SplitType } from '@/types/fitness';

export function WorkoutPlannerPage() {
  const navigate = useNavigate();
  const {
    profile,
    sessions,
    workoutPlans,
    generateAndSavePlan,
    setActivePlan,
    updatePlanDay,
    deletePlan,
    startWorkoutSession,
  } = useAppStore();

  const { data, save } = useDeviceData();
  const [weekError, setWeekError] = useState(false);
  const {readiness, setReadiness} = useReadiness(profile?.id);
  const [splitType, setSplitType] = useState<SplitType>('upper_lower');
  const [customName, setCustomName] = useState('');
  const [selectedDay, setSelectedDay] = useState(
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()],
  );
  const [selectedCustomIds, setSelectedCustomIds] = useState<string[]>([
    'barbell-squat',
    'push-up',
    'bicep-curl',
    'shoulder-press',
    'plank',
  ]);

  const activePlan = useMemo(() => workoutPlans.find((p) => p.isActive) ?? workoutPlans[0], [workoutPlans]);

  const week = activePlan ? (data.programWeeks?.[activePlan.id] ?? 0) : 0;
  const setWeek = (value: number) => {
    if (activePlan)
      setWeekError(!save((d) => ({ ...d, programWeeks: { ...d.programWeeks, [activePlan.id]: value } })));
  };
  const handleGenerate = () => {
    generateAndSavePlan({
      splitType,
      customName: customName.trim() || undefined,
      customExerciseIds: splitType === 'custom' ? selectedCustomIds : undefined,
    });
    setCustomName('');
  };

  const toggleCustomExercise = (id: string) => {
    setSelectedCustomIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSwapExercise = (dayId: string, orderIndex: number, nextExerciseId: string) => {
    if (!activePlan) return;
    const day = activePlan.days.find((d) => d.id === dayId);
    if (!day) return;
    const replacement = swapOptions(day.exercises[orderIndex], day, profile, activePlan).find(
      (e) => e.exerciseId === nextExerciseId,
    );
    if (replacement)
      updatePlanDay(activePlan.id, {
        ...day,
        exercises: day.exercises.map((ex, i) => (i === orderIndex ? replacement : ex)),
      });
  };

  const handleAdjustSets = (dayId: string, orderIndex: number, delta: number) => {
    if (!activePlan) return;
    const day = activePlan.days.find((d) => d.id === dayId);
    if (!day) return;
    const updatedDay = {
      ...day,
      exercises: day.exercises.map((ex, i) =>
        i === orderIndex
          ? {
              ...ex,
              sets: Math.max(1, Math.min(8, ex.sets + delta)),
            }
          : ex,
      ),
    };
    updatePlanDay(activePlan.id, updatedDay);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-heading">Workout Planner</h1>
          <p className="text-sm text-muted">
            A clear view of your week. Adjust your sessions and make room for recovery.
          </p>
        </div>
      </div>

      {/* Generator Controls */}
      <details className="rounded-2xl border border-line bg-panel p-5" open={!activePlan || undefined}>
        <summary className="cursor-pointer text-sm font-semibold">Build a new plan</summary>
        <div className="mt-5 space-y-4">
          <CardHeader>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              <CardTitle>Generate or Customize Workout Plan</CardTitle>
            </div>
            <Link to="/programs" className="section-link">
              Browse programs
            </Link>
          </CardHeader>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs text-muted">Split Structure</label>
              <Select
                aria-label="Split structure"
                value={splitType}
                onChange={(e) => setSplitType(e.target.value as SplitType)}
              >
                <option value="full_body">Full-Body Workout</option>
                <option value="upper_lower">Upper / Lower Split</option>
                <option value="push_pull_legs">Push / Pull / Legs Split</option>
                <option value="bodyweight">Bodyweight Workout</option>
                <option value="custom">Custom Selection</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted">Plan Name (Optional)</label>
              <Input
                aria-label="Plan name"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Spring Strength Block"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleGenerate} className="w-full">
                <RefreshCw className="h-4 w-4" />
                Generate & Save Plan
              </Button>
            </div>
          </div>

          {splitType === 'custom' ? (
            <div className="rounded-xl border border-line bg-canvas/70 p-3">
              <p className="mb-2 text-xs font-medium text-muted">
                Pick exercises for your custom template ({selectedCustomIds.length} selected):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EXERCISES.map((ex) => {
                  const picked = selectedCustomIds.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => toggleCustomExercise(ex.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        picked ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted'
                      }`}
                    >
                      {ex.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </details>

      {/* Saved Plans Switcher */}
      {workoutPlans.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {workoutPlans.map((plan) => (
            <div
              key={plan.id}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                plan.id === activePlan?.id
                  ? 'border-accent/50 bg-accent/10 text-ink'
                  : 'border-line bg-panel text-muted'
              }`}
            >
              <button
                type="button"
                onClick={() => setActivePlan(plan.id)}
                className="flex items-center gap-1.5 font-medium"
              >
                {plan.id === activePlan?.id ? <Check className="h-3.5 w-3.5 text-accent" /> : null}
                <span>{plan.name}</span>
              </button>
              <button
                type="button"
                onClick={() => deletePlan(plan.id)}
                className="text-muted hover:text-[#EF4444]"
                aria-label={`Delete ${plan.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {/* Active Plan Breakdown */}
      {!activePlan ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="No Saved Workout Plans"
          description="Select a split structure above and generate a safe, explainable weekly plan."
          action={<Button onClick={handleGenerate}>Generate Plan Now</Button>}
        />
      ) : (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold">{activePlan.name}</h2>
                <p className="mt-1 text-sm text-muted">{activePlan.rationale}</p>
              </div>
              <Badge variant="accent">{activePlan.daysPerWeek} days / week</Badge>
            </div>
            <p className="mt-3 rounded-xl bg-canvas/70 p-3 text-xs text-muted">
              <strong className="text-ink">Progression Guidance:</strong> {activePlan.progressionRule}
            </p>
          </Card>

          <Card className="space-y-3">
            <CardTitle>Four-week program</CardTitle>
            {weekError && <p role="alert">Week could not be saved on this device.</p>}
            <p className="text-sm text-muted">
              Use your saved schedule each week. Week selection stays on this device. Choose how you feel each
              day. This preview does not overwrite the plan. Edits change the baseline.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Program week
                <Select value={week} onChange={(e) => setWeek(Number(e.target.value))}>
                  {weeks.map((title, i) => (
                    <option key={i} value={i}>
                      {title}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                Readiness
                <Select value={readiness} onChange={(e) => setReadiness(e.target.value as Readiness)}>
                  <option value="normal">Ready</option>
                  <option value="reduced">Take it easier</option>
                  <option value="rest">Rest today</option>
                </Select>
              </label>
            </div>
            <p className="text-xs text-muted">
              {
                {
                  beginner: 'Start with an easier variation and repeat until every rep is controlled.',
                  intermediate: 'Keep the same range and tempo across sets before building.',
                  advanced: 'Check recovery and repeatable range before increasing one variable.',
                }[activePlan.experienceLevel]
              }{' '}
              Skip movements that hurt. This template has not been professionally reviewed.
            </p>
          </Card>
          <div
            className="grid grid-cols-4 gap-2 sm:grid-cols-7"
            role="group"
            aria-label="Choose a training day"
          >
            {activePlan.days.map((day) => (
              <button
                type="button"
                key={day.id}
                aria-pressed={selectedDay === day.dayName}
                onClick={() => setSelectedDay(day.dayName)}
                className={
                  'min-h-20 rounded-xl border p-3 text-left ' +
                  (selectedDay === day.dayName ? 'border-accent bg-accent/10' : 'border-line bg-panel')
                }
              >
                <span className="block text-sm font-semibold">{day.dayName}</span>
                <span className="mt-1 block text-xs text-muted">
                  {day.isRestDay ? 'Recovery' : day.exercises.length + ' exercises'}
                </span>
              </button>
            ))}
          </div>
          <div>
            {activePlan.days
              .filter((day) => day.dayName === selectedDay)
              .map((day) => adjustDay(day, sessions, week, readiness))
              .map((day) => (
                <Card key={day.id} className="space-y-5">
                  <CardHeader>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                        {day.dayName}
                      </p>
                      <CardTitle>{day.title}</CardTitle>
                    </div>
                    {day.isRestDay ? (
                      <Badge variant="outline">Rest Day</Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => {
                          const sid = startWorkoutSession(day, activePlan.id);
                          navigate(`/workout-session/${sid}`);
                        }}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Start
                      </Button>
                    )}
                  </CardHeader>

                  <p className="text-xs text-muted">
                    <strong className="text-ink">Warm-up:</strong> {day.warmupGuidance}
                  </p>

                  {!day.isRestDay ? (
                    <div className="space-y-1">
                      {day.exercises.map((planned, idx) => {
                        const ex = EXERCISE_MAP[planned.exerciseId];
                        return (
                          <div key={planned.id} className="border-b border-line py-5 space-y-3 last:border-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-ink">
                                  {idx + 1}. {ex?.name ?? planned.exerciseId}
                                </p>
                                <p className="text-xs text-muted">
                                  {planned.sets} sets × {planned.repRange} • Rest {planned.restSeconds}s •{' '}
                                  {planned.intensityGuidance}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <div className="flex items-center rounded-lg border border-line bg-panel text-xs">
                                  <button
                                    type="button"
                                    aria-label={`Decrease sets for ${ex?.name}`}
                                    onClick={() => handleAdjustSets(day.id, idx, -1)}
                                    className="px-2 py-1 text-muted hover:text-ink"
                                  >
                                    -
                                  </button>
                                  <span className="px-1.5 font-mono text-xs text-ink">
                                    {activePlan.days.find((d) => d.id === day.id)?.exercises[idx].sets} sets
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Increase sets for ${ex?.name}`}
                                    onClick={() => handleAdjustSets(day.id, idx, 1)}
                                    className="px-2 py-1 text-muted hover:text-ink"
                                  >
                                    +
                                  </button>
                                </div>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => navigate(`/simulation/${planned.exerciseId}`)}
                                >
                                  3D
                                </Button>
                                <Select
                                  aria-label={`Swap ${ex?.name}`}
                                  value={planned.exerciseId}
                                  onChange={(e) => handleSwapExercise(day.id, idx, e.target.value)}
                                  className="h-8 w-36 text-xs"
                                >
                                  <option value={planned.exerciseId}>Keep ({ex?.name})</option>
                                  {swapOptions(planned, day, profile, activePlan).map(
                                    ({ exerciseId: altId }) => (
                                      <option key={altId} value={altId}>
                                        Swap: {EXERCISE_MAP[altId]?.name ?? altId}
                                      </option>
                                    ),
                                  )}
                                </Select>
                              </div>
                            </div>
                            <p className="text-xs text-muted">
                              {ex?.movementPattern.replaceAll('_', ' ')} for{' '}
                              {planned.targetMuscles.join(', ')} using {ex?.equipment.join(', ')}.{' '}
                              {planned.progressionNote}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </Card>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
