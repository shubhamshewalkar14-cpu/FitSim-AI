import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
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
    workoutPlans,
    generateAndSavePlan,
    setActivePlan,
    updatePlanDay,
    deletePlan,
    startWorkoutSession,
  } = useAppStore();

  const [splitType, setSplitType] = useState<SplitType>('upper_lower');
  const [customName, setCustomName] = useState('');
  const [selectedCustomIds, setSelectedCustomIds] = useState<string[]>([
    'barbell-squat',
    'push-up',
    'bicep-curl',
    'shoulder-press',
    'plank',
  ]);

  const activePlan = useMemo(
    () => workoutPlans.find((p) => p.isActive) ?? workoutPlans[0],
    [workoutPlans]
  );

  const handleGenerate = () => {
    generateAndSavePlan({
      splitType,
      customName: customName.trim() || undefined,
      customExerciseIds: splitType === 'custom' ? selectedCustomIds : undefined,
    });
    setCustomName('');
  };

  const toggleCustomExercise = (id: string) => {
    setSelectedCustomIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSwapExercise = (dayId: string, orderIndex: number, nextExerciseId: string) => {
    if (!activePlan) return;
    const day = activePlan.days.find((d) => d.id === dayId);
    if (!day) return;
    const nextEx = EXERCISE_MAP[nextExerciseId];
    if (!nextEx) return;
    const updatedDay = {
      ...day,
      exercises: day.exercises.map((ex, i) =>
        i === orderIndex
          ? {
              ...ex,
              exerciseId: nextExerciseId,
              targetMuscles: nextEx.primaryMuscles,
              alternatives: nextEx.alternatives,
            }
          : ex
      ),
    };
    updatePlanDay(activePlan.id, updatedDay);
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
          : ex
      ),
    };
    updatePlanDay(activePlan.id, updatedDay);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Workout Planner</h1>
          <p className="text-sm text-[#94A3B8]">
            Deterministic, explainable programming tailored to your profile, equipment, and recovery.
          </p>
        </div>
      </div>

      {/* Generator Controls */}
      <Card elevated className="space-y-4">
        <CardHeader>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#B5F23D]" />
            <CardTitle>Generate or Customize Workout Plan</CardTitle>
          </div>
          <Badge variant="accent">Rule-Based Engine</Badge>
        </CardHeader>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs text-[#94A3B8]">Split Structure</label>
            <Select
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
            <label className="mb-1.5 block text-xs text-[#94A3B8]">Plan Name (Optional)</label>
            <Input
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
          <div className="rounded-xl border border-[#94A3B8]/15 bg-[#0B0F14]/70 p-3">
            <p className="mb-2 text-xs font-medium text-[#94A3B8]">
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
                      picked
                        ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                        : 'border-[#94A3B8]/20 text-[#94A3B8]'
                    }`}
                  >
                    {ex.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </Card>

      {/* Saved Plans Switcher */}
      {workoutPlans.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {workoutPlans.map((plan) => (
            <div
              key={plan.id}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                plan.id === activePlan?.id
                  ? 'border-[#B5F23D]/50 bg-[#B5F23D]/10 text-[#F8FAFC]'
                  : 'border-[#94A3B8]/15 bg-[#151B23] text-[#94A3B8]'
              }`}
            >
              <button
                type="button"
                onClick={() => setActivePlan(plan.id)}
                className="flex items-center gap-1.5 font-medium"
              >
                {plan.id === activePlan?.id ? (
                  <Check className="h-3.5 w-3.5 text-[#B5F23D]" />
                ) : null}
                <span>{plan.name}</span>
              </button>
              <button
                type="button"
                onClick={() => deletePlan(plan.id)}
                className="text-[#94A3B8] hover:text-[#EF4444]"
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
                <p className="mt-1 text-sm text-[#94A3B8]">{activePlan.rationale}</p>
              </div>
              <Badge variant="accent">{activePlan.daysPerWeek} days / week</Badge>
            </div>
            <p className="mt-3 rounded-xl bg-[#0B0F14]/70 p-3 text-xs text-[#94A3B8]">
              <strong className="text-[#F8FAFC]">Progression Guidance:</strong>{' '}
              {activePlan.progressionRule}
            </p>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {activePlan.days.map((day) => (
              <Card key={day.id} className="space-y-3">
                <CardHeader>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#B5F23D]">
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

                <p className="text-xs text-[#94A3B8]">
                  <strong className="text-[#F8FAFC]">Warm-up:</strong> {day.warmupGuidance}
                </p>

                {!day.isRestDay ? (
                  <div className="space-y-2.5">
                    {day.exercises.map((planned, idx) => {
                      const ex = EXERCISE_MAP[planned.exerciseId];
                      return (
                        <div
                          key={planned.id}
                          className="rounded-xl border border-[#94A3B8]/15 bg-[#0B0F14]/75 p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#F8FAFC]">
                                {idx + 1}. {ex?.name ?? planned.exerciseId}
                              </p>
                              <p className="text-xs text-[#94A3B8]">
                                {planned.sets} sets × {planned.repRange} • Rest {planned.restSeconds}s •{' '}
                                {planned.intensityGuidance}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <div className="flex items-center rounded-lg border border-[#94A3B8]/20 bg-[#151B23] text-xs">
                                <button
                                  type="button"
                                  aria-label={`Decrease sets for ${ex?.name}`}
                                  onClick={() => handleAdjustSets(day.id, idx, -1)}
                                  className="px-2 py-1 text-[#94A3B8] hover:text-[#F8FAFC]"
                                >
                                  -
                                </button>
                                <span className="px-1.5 font-mono text-[11px] text-[#F8FAFC]">
                                  {planned.sets}s
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase sets for ${ex?.name}`}
                                  onClick={() => handleAdjustSets(day.id, idx, 1)}
                                  className="px-2 py-1 text-[#94A3B8] hover:text-[#F8FAFC]"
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
                                onChange={(e) =>
                                  handleSwapExercise(day.id, idx, e.target.value)
                                }
                                className="h-8 w-36 text-xs"
                              >
                                <option value={planned.exerciseId}>Keep ({ex?.name})</option>
                                {planned.alternatives.map((altId) => (
                                  <option key={altId} value={altId}>
                                    Swap: {EXERCISE_MAP[altId]?.name ?? altId}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </div>
                          <p className="text-[11px] text-[#94A3B8]">{planned.progressionNote}</p>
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
