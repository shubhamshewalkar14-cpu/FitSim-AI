import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Pause,
  Play,
  SkipForward,
  Timer,
  Trash2,
} from 'lucide-react';
import { SimulationCanvas } from '@/components/simulation/SimulationCanvas';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState, Input, Select } from '@/components/ui/Primitives';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { formatDuration } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { WorkoutSessionRecord } from '@/types/fitness';

export function WorkoutSessionPage() {
  const navigate = useNavigate();
  const {
    activeWorkout,
    sessions,
    startQuickWorkoutSession,
    logWorkoutSet,
    replaceActiveExercise,
    skipActiveExercise,
    setActiveExerciseIndex,
    togglePauseWorkout,
    tickRestTimer,
    clearRestTimer,
    completeActiveWorkout,
    discardActiveWorkout,
  } = useAppStore();

  const [repsInput, setRepsInput] = useState(10);
  const [weightInput, setWeightInput] = useState(20);
  const [difficulty, setDifficulty] =
    useState<NonNullable<WorkoutSessionRecord['perceivedDifficulty']>>('moderate');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!activeWorkout?.restRunning) return;
    const id = window.setInterval(() => {
      tickRestTimer();
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout?.restRunning, tickRestTimer]);

  const currentItem = activeWorkout
    ? activeWorkout.exerciseQueue[activeWorkout.currentExerciseIndex]
    : undefined;
  const currentExercise = currentItem ? EXERCISE_MAP[currentItem.exerciseId] : undefined;

  useEffect(() => {
    if (currentItem) {
      setRepsInput(currentItem.targetReps);
    }
  }, [currentItem?.exerciseId, currentItem?.targetReps]);

  const previousSetsForExercise = useMemo(() => {
    if (!currentExercise) return [];
    for (const s of sessions) {
      if (s.status !== 'completed') continue;
      const matches = s.sets.filter((st) => st.exerciseId === currentExercise.id);
      if (matches.length > 0) return matches;
    }
    return [];
  }, [sessions, currentExercise]);

  if (!activeWorkout || !currentExercise || !currentItem) {
    return (
      <EmptyState
        icon={<Play className="h-5 w-5" />}
        title="No Active Workout Session"
        description="Start a planned day from your Workout Planner or launch a quick full-body session."
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => navigate('/workout-planner')}>Go to Planner</Button>
            <Button
              variant="secondary"
              onClick={() => {
                const sid = startQuickWorkoutSession('Quick Full-Body Session', [
                  'barbell-squat',
                  'push-up',
                  'bicep-curl',
                  'plank',
                ]);
                navigate(`/workout-session/${sid}`);
              }}
            >
              Start Quick Session
            </Button>
          </div>
        }
      />
    );
  }

  const setsDoneForCurrent = activeWorkout.loggedSets.filter(
    (s) => s.exerciseId === currentExercise.id
  );

  const handleCompleteSet = () => {
    logWorkoutSet({
      exerciseId: currentExercise.id,
      setNumber: setsDoneForCurrent.length + 1,
      reps: Math.max(1, repsInput),
      weightKg: currentExercise.isBodyweight ? Math.max(0, weightInput) : Math.max(0, weightInput),
      trackingSource: 'manual',
    });
  };

  const handleFinish = () => {
    completeActiveWorkout(difficulty, notes);
    navigate('/progress');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl font-bold">{activeWorkout.title}</h1>
            <Badge variant={activeWorkout.isPaused ? 'warning' : 'accent'}>
              {activeWorkout.isPaused ? 'Paused' : 'In Progress'}
            </Badge>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Progress persists automatically across browser refreshes • {activeWorkout.loggedSets.length} sets logged
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={togglePauseWorkout}>
            {activeWorkout.isPaused ? (
              <>
                <Play className="h-3.5 w-3.5" /> Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              discardActiveWorkout();
              navigate('/dashboard');
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Discard
          </Button>
        </div>
      </div>

      {/* Exercise Queue Pills */}
      <div className="flex flex-wrap gap-2">
        {activeWorkout.exerciseQueue.map((item, idx) => {
          const ex = EXERCISE_MAP[item.exerciseId];
          const doneCount = activeWorkout.loggedSets.filter(
            (s) => s.exerciseId === item.exerciseId
          ).length;
          return (
            <button
              key={`${item.exerciseId}-${idx}`}
              type="button"
              onClick={() => setActiveExerciseIndex(idx)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                idx === activeWorkout.currentExerciseIndex
                  ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                  : 'border-[#94A3B8]/20 bg-[#151B23] text-[#94A3B8]'
              }`}
            >
              {idx + 1}. {ex?.name} ({doneCount}/{item.targetSets})
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Active Exercise Controls & Set Logger */}
        <div className="lg:col-span-7 space-y-4">
          <Card elevated className="space-y-4">
            <CardHeader>
              <div>
                <p className="text-xs text-[#B5F23D] font-semibold uppercase tracking-wider">
                  Exercise {activeWorkout.currentExerciseIndex + 1} of{' '}
                  {activeWorkout.exerciseQueue.length}
                </p>
                <CardTitle className="text-xl">{currentExercise.name}</CardTitle>
              </div>
              <Badge variant="accent">
                Set {setsDoneForCurrent.length + 1} / {currentItem.targetSets}
              </Badge>
            </CardHeader>

            {/* Rest Timer Banner */}
            {activeWorkout.restRemainingSeconds > 0 ? (
              <div className="flex items-center justify-between rounded-xl border border-[#B5F23D]/35 bg-[#B5F23D]/10 px-4 py-2.5 text-sm">
                <span className="flex items-center gap-2 font-medium text-[#B5F23D]">
                  <Timer className="h-4 w-4" />
                  Rest Timer: {formatDuration(activeWorkout.restRemainingSeconds)}
                </span>
                <Button size="sm" variant="ghost" onClick={clearRestTimer}>
                  Skip Rest
                </Button>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-[#94A3B8]">
                  Manual Repetitions (Target: {currentItem.targetReps})
                </label>
                <Input
                  type="number"
                  min={1}
                  value={repsInput}
                  onChange={(e) => setRepsInput(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-[#94A3B8]">
                  External Load (kg){currentExercise.isBodyweight ? ' (0 for bodyweight)' : ''}
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  value={weightInput}
                  onChange={(e) => setWeightInput(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={handleCompleteSet} disabled={activeWorkout.isPaused}>
                <CheckCircle2 className="h-4 w-4" />
                Complete Set
              </Button>
              <Button variant="secondary" onClick={skipActiveExercise}>
                <SkipForward className="h-4 w-4" />
                Skip / Next Exercise
              </Button>
              {currentExercise.poseConfig.supported ? (
                <Button
                  variant="outline"
                  onClick={() => navigate(`/live-trainer?exercise=${currentExercise.id}`)}
                >
                  <Camera className="h-4 w-4 text-[#B5F23D]" />
                  Live Pose Reps
                </Button>
              ) : null}
              <Select
                aria-label="Replace current exercise"
                value={currentExercise.id}
                onChange={(e) =>
                  replaceActiveExercise(activeWorkout.currentExerciseIndex, e.target.value)
                }
                className="w-48"
              >
                <option value={currentExercise.id}>Replace exercise...</option>
                {EXERCISES.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </Select>
            </div>

            {previousSetsForExercise.length > 0 ? (
              <div className="rounded-xl bg-[#0B0F14]/75 p-3 text-xs text-[#94A3B8]">
                <p className="font-medium text-[#F8FAFC] mb-1">Previous Performance</p>
                <div className="flex flex-wrap gap-2">
                  {previousSetsForExercise.map((s) => (
                    <Badge key={s.id} variant="outline">
                      Set {s.setNumber}: {s.weightKg}kg × {s.reps}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}

            {setsDoneForCurrent.length > 0 ? (
              <div className="space-y-1.5 border-t border-[#94A3B8]/15 pt-3">
                <p className="text-xs font-medium text-[#94A3B8]">Logged This Session</p>
                <div className="flex flex-wrap gap-2">
                  {setsDoneForCurrent.map((s) => (
                    <Badge key={s.id} variant="accent">
                      Set {s.setNumber}: {s.weightKg}kg × {s.reps}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

          <Card className="space-y-3">
            <CardTitle>Finish Workout</CardTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-[#94A3B8]">
                  Session Difficulty (drives conservative progression)
                </label>
                <Select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(
                      e.target.value as NonNullable<WorkoutSessionRecord['perceivedDifficulty']>
                    )
                  }
                >
                  <option value="easy">Easy (room to progress)</option>
                  <option value="moderate">Moderate (on target)</option>
                  <option value="hard">Hard (high effort)</option>
                  <option value="very_hard">Very Hard (prioritize recovery)</option>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-[#94A3B8]">Session Notes</label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional form or energy notes..."
                />
              </div>
            </div>
            <Button onClick={handleFinish} className="w-full">
              Complete & Save Workout
            </Button>
          </Card>
        </div>

        {/* Right: Compact 3D Exercise Preview */}
        <div className="lg:col-span-5">
          <Card className="space-y-3">
            <CardTitle>3D Form Preview</CardTitle>
            <SimulationCanvas exercise={currentExercise} compact />
          </Card>
        </div>
      </div>
    </div>
  );
}
