import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Camera, CheckCircle2, Pause, Play, SkipForward, Timer, Trash2 } from 'lucide-react';
import { SimulationCanvas } from '@/components/simulation/SimulationCanvas';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState, Input, Select } from '@/components/ui/Primitives';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { formatDuration } from '@/lib/utils';
import { setsForQueueItem, workoutStep } from '@/engine/workoutSession';
import { useAppStore } from '@/store/useAppStore';
import type { WorkoutSessionRecord } from '@/types/fitness';

export function WorkoutSessionPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const {
    activeWorkout,
    sessions,
    startQuickWorkoutSession,
    logWorkoutSet,
    replaceActiveExercise,
    skipActiveExercise,
    setActiveExerciseIndex,
    togglePauseWorkout,
    clearRestTimer,
    setAutoAdvance,
    advanceAfterRest,
    completeActiveWorkout,
    discardActiveWorkout,
  } = useAppStore();

  const [announce, setAnnounce] = useState(false);
  const [draft, setDraft] = useState<{
    key: string;
    repsInput: number;
    weightInput: number;
    weightedVariation: boolean;
    setEffort: string;
  }>();
  const [difficulty, setDifficulty] =
    useState<NonNullable<WorkoutSessionRecord['perceivedDifficulty']>>('moderate');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!announce || !id) return;
    return useAppStore.subscribe((state, previous) => {
      const before = previous.activeWorkout;
      const after = state.activeWorkout;
      if (
        before?.sessionId === id &&
        before.restRunning &&
        (before.restEndsAtMs ?? Infinity) <= Date.now() &&
        after?.sessionId === id &&
        !after.restRunning &&
        !after.isPaused
      ) {
        window.speechSynthesis?.speak(new SpeechSynthesisUtterance('Rest complete.'));
      }
    });
  }, [announce, id]);

  const currentItem = activeWorkout
    ? activeWorkout.exerciseQueue[activeWorkout.currentExerciseIndex]
    : undefined;
  const currentExercise = currentItem ? EXERCISE_MAP[currentItem.exerciseId] : undefined;

  const previousSetsForExercise = useMemo(() => {
    if (!currentExercise) return [];
    for (const s of sessions) {
      if (s.status !== 'completed') continue;
      const matches = s.sets.filter((st) => st.exerciseId === currentExercise.id);
      if (matches.length > 0) return matches;
    }
    return [];
  }, [sessions, currentExercise]);

  const historical = sessions.find((session) => session.id === id && session.status === 'completed');
  if (historical)
    return (
      <Card className="space-y-4">
        <CardTitle>{historical.title}</CardTitle>
        <p>Completed workout · {formatDuration(historical.durationSeconds)}</p>
        {historical.sets.map((logged) => (
          <p key={logged.id}>
            {EXERCISE_MAP[logged.exerciseId]?.name ?? logged.exerciseId} — Set {logged.setNumber}:{' '}
            {logged.rpe !== undefined && 'RPE ' + logged.rpe + ' / '}
            {logged.durationSeconds !== undefined
              ? `${logged.durationSeconds}s hold`
              : `${logged.reps} reps × ${logged.weightKg}kg`}
          </p>
        ))}
        <Button onClick={() => navigate('/progress')}>Back to Progress</Button>
      </Card>
    );

  if (!activeWorkout || activeWorkout.sessionId !== id || !currentExercise || !currentItem) {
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

  const {
    sets: setsDoneForCurrent,
    complete: currentDone,
    setNumber,
    nextIndex,
  } = workoutStep(activeWorkout);
  const upcoming = currentDone ? activeWorkout.exerciseQueue[nextIndex] : undefined;
  const nextLabel = !currentDone ? 'Next set' : upcoming ? 'Next exercise' : 'Workout summary';
  // Never render the previous exercise's inputs, even for one frame while a new
  // hold or movement starts. Only this queue slot may supply previous values.
  const key = [id, activeWorkout.currentExerciseIndex, currentItem.exerciseId].join(':');
  const last = setsDoneForCurrent.at(-1);
  const fields =
    draft?.key === key
      ? draft
      : {
          key,
          repsInput: last?.durationSeconds ?? last?.reps ?? currentItem.targetReps,
          weightInput: last?.weightKg ?? 0,
          weightedVariation: (last?.weightKg ?? 0) > 0,
          setEffort: '',
        };
  const { repsInput, weightInput, weightedVariation, setEffort } = fields;

  const handleCompleteSet = () => {
    const timed = currentExercise.movementPattern === 'core_stability';
    const saved = logWorkoutSet(
      {
        exerciseId: currentExercise.id,
        queueIndex: activeWorkout.currentExerciseIndex,
        setNumber,
        reps: timed ? 0 : Math.max(1, repsInput),
        durationSeconds: timed ? Math.max(1, repsInput) : undefined,
        weightKg: currentExercise.isBodyweight && !weightedVariation ? 0 : Math.max(0, weightInput),
        rpe: setEffort ? Number(setEffort) : undefined,
        trackingSource: 'manual',
      },
      activeWorkout.sessionId,
    );
    if (saved) setDraft(undefined);
  };

  const handleFinish = () => {
    completeActiveWorkout(difficulty, notes);
    navigate('/progress');
  };

  if (activeWorkout.summaryReady)
    return (
      <Card className="space-y-4">
        <h1 className="page-heading">Workout completion summary</h1>
        <CardTitle>{activeWorkout.title}</CardTitle>
        <p>{activeWorkout.loggedSets.length} sets completed. Review and save your workout.</p>
        {activeWorkout.loggedSets.map((logged) => (
          <p key={logged.id}>
            {EXERCISE_MAP[logged.exerciseId]?.name} — Set {logged.setNumber}:{' '}
            {logged.durationSeconds !== undefined
              ? `${logged.durationSeconds}s hold · ${logged.weightKg}kg external load`
              : `${logged.reps} reps × ${logged.weightKg}kg`}
          </p>
        ))}
        <Select
          aria-label="Session difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
        >
          <option value="easy">Easy</option>
          <option value="moderate">Moderate</option>
          <option value="hard">Hard</option>
          <option value="very_hard">Very Hard</option>
        </Select>
        <Input
          aria-label="Session notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional form or energy notes..."
        />
        <Button onClick={handleFinish}>Complete & Save Workout</Button>
        <Button variant="secondary" onClick={() => setActiveExerciseIndex(0)}>
          Review exercises
        </Button>
      </Card>
    );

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
          <p className="text-xs text-muted">
            Progress persists automatically across browser refreshes • {activeWorkout.loggedSets.length} sets
            logged
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={activeWorkout.autoAdvance !== false}
              onChange={(e) => setAutoAdvance(e.target.checked)}
            />{' '}
            Auto Advance
          </label>
          {'speechSynthesis' in window && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} />{' '}
              Speak rest end
            </label>
          )}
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
              if (!window.confirm('Discard this workout? It will not count toward your completed history.'))
                return;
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
          const doneCount = setsForQueueItem(activeWorkout, idx).length;
          return (
            <button
              key={`${item.exerciseId}-${idx}`}
              type="button"
              onClick={() => setActiveExerciseIndex(idx)}
              aria-current={idx === activeWorkout.currentExerciseIndex ? 'step' : undefined}
              disabled={activeWorkout.isPaused}
              className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                idx === activeWorkout.currentExerciseIndex
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-line bg-panel text-muted'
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
          <Card className="space-y-6">
            <CardHeader>
              <div>
                <p className="text-xs text-accent font-semibold uppercase tracking-wider">
                  Exercise {activeWorkout.currentExerciseIndex + 1} of {activeWorkout.exerciseQueue.length}
                </p>
                <CardTitle className="text-xl">{currentExercise.name}</CardTitle>
              </div>
              <Badge variant="accent">
                <span aria-live="polite" aria-atomic="true">
                  Set {setNumber} of {currentItem.targetSets}
                </span>
              </Badge>
            </CardHeader>

            {/* Rest Timer Banner */}
            {activeWorkout.restRunning || (activeWorkout.isPaused && activeWorkout.pendingAdvance) ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/35 bg-accent/10 px-4 py-2.5 text-sm">
                <span className="flex items-center gap-2 font-medium text-accent">
                  <Timer className="h-4 w-4" />
                  {activeWorkout.autoAdvance === false ? 'Rest ends in' : `${nextLabel} starts in`}{' '}
                  {formatDuration(activeWorkout.restRemainingSeconds)}
                  {activeWorkout.isPaused ? ' (paused)' : ''}
                  {upcoming && ' · ' + EXERCISE_MAP[upcoming.exerciseId]?.name}
                  {!currentDone && ' · Set ' + (setNumber + 1) + ' of ' + currentItem.targetSets}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => clearRestTimer(activeWorkout.sessionId, activeWorkout.restToken)}
                  disabled={activeWorkout.isPaused}
                >
                  Skip Rest
                </Button>
              </div>
            ) : null}

            {activeWorkout.pendingAdvance && !activeWorkout.restRunning && !activeWorkout.isPaused && (
              <Button onClick={advanceAfterRest}>Continue to {nextLabel.toLowerCase()}</Button>
            )}
            {activeWorkout.reviewingCompleted && (
              <p className="text-sm text-accent">Reviewing a completed exercise · All sets logged</p>
            )}
            <p className="text-xs text-muted">Rest between sets: {currentItem.restSeconds}s</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-muted">
                  {currentExercise.movementPattern === 'core_stability' ? 'Hold seconds' : 'Repetitions'}{' '}
                  (target: {currentItem.targetReps})
                </label>
                <Input
                  type="number"
                  min={1}
                  aria-label={
                    currentExercise.movementPattern === 'core_stability' ? 'Hold seconds' : 'Repetitions'
                  }
                  className="h-16 text-2xl font-heading tabular-nums"
                  value={repsInput}
                  onChange={(e) => setDraft({ ...fields, repsInput: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-muted">
                  External Load (kg){currentExercise.isBodyweight ? ' (0 for bodyweight)' : ''}
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  aria-label="External load in kilograms"
                  className="h-16 text-2xl font-heading tabular-nums"
                  value={weightInput}
                  disabled={currentExercise.isBodyweight && !weightedVariation}
                  onChange={(e) => setDraft({ ...fields, weightInput: Number(e.target.value) })}
                />
              </div>
            </div>

            <label className="flex flex-wrap items-center gap-2 text-sm">
              Set effort (optional)
              <Select
                className="w-auto"
                value={setEffort}
                onChange={(e) => setDraft({ ...fields, setEffort: e.target.value })}
                disabled={activeWorkout.pendingAdvance || activeWorkout.isPaused}
              >
                <option value="">Not rated</option>
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    RPE {i + 1}
                    {i === 0 ? ' - very easy' : i === 9 ? ' - maximum' : ''}
                  </option>
                ))}
              </Select>
            </label>
            {currentExercise.isBodyweight && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={weightedVariation}
                  onChange={(e) => {
                    setDraft({
                      ...fields,
                      weightedVariation: e.target.checked,
                      weightInput: e.target.checked ? weightInput : 0,
                    });
                  }}
                />{' '}
                Weighted variation
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                className="min-h-12 w-full sm:w-auto"
                onClick={handleCompleteSet}
                disabled={
                  activeWorkout.isPaused ||
                  activeWorkout.restRunning ||
                  activeWorkout.pendingAdvance ||
                  currentDone ||
                  repsInput > (currentExercise.movementPattern === 'core_stability' ? 3600 : 500) ||
                  weightInput > 1000 ||
                  !Number.isFinite(repsInput) ||
                  repsInput < 1 ||
                  !Number.isInteger(repsInput) ||
                  !Number.isFinite(weightInput) ||
                  weightInput < 0
                }
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Set
              </Button>
              <Button
                variant="outline"
                onClick={() => setActiveExerciseIndex(activeWorkout.currentExerciseIndex - 1)}
                disabled={activeWorkout.isPaused || activeWorkout.currentExerciseIndex === 0}
              >
                Previous exercise
              </Button>
              <Button variant="secondary" onClick={skipActiveExercise} disabled={activeWorkout.isPaused}>
                <SkipForward className="h-4 w-4" />
                Skip / Next Exercise
              </Button>
              {currentExercise.poseConfig.supported ? (
                <Button
                  variant="outline"
                  onClick={() => navigate(`/live-trainer?exercise=${currentExercise.id}`)}
                >
                  <Camera className="h-4 w-4 text-accent" />
                  Live Pose Reps
                </Button>
              ) : null}
              <Select
                aria-label="Replace current exercise"
                disabled={activeWorkout.pendingAdvance || activeWorkout.restRunning || activeWorkout.isPaused}
                value={currentExercise.id}
                onChange={(e) => replaceActiveExercise(activeWorkout.currentExerciseIndex, e.target.value)}
                className="w-48"
              >
                <option value={currentExercise.id}>Replace exercise...</option>
                {EXERCISES.filter((ex) => ex.id !== currentExercise.id).map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </Select>
            </div>

            {previousSetsForExercise.length > 0 ? (
              <div className="rounded-xl bg-canvas/75 p-3 text-xs text-muted">
                <p className="font-medium text-ink mb-1">Previous Performance</p>
                <div className="flex flex-wrap gap-2">
                  {previousSetsForExercise.map((s) => (
                    <Badge key={s.id} variant="outline">
                      Set {s.setNumber}:{' '}
                      {s.durationSeconds !== undefined
                        ? `${s.durationSeconds}s hold`
                        : `${s.weightKg}kg × ${s.reps}`}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}

            {setsDoneForCurrent.length > 0 ? (
              <div className="space-y-1.5 border-t border-line pt-3">
                <p className="text-xs font-medium text-muted">Logged This Session</p>
                <div className="flex flex-wrap gap-2">
                  {setsDoneForCurrent.map((s) => (
                    <Badge key={s.id} variant="accent">
                      Set {s.setNumber}:{' '}
                      {s.durationSeconds !== undefined
                        ? `${s.durationSeconds}s hold`
                        : `${s.weightKg}kg × ${s.reps}`}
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
                <label className="mb-1.5 block text-xs text-muted">How did this session feel?</label>
                <Select
                  aria-label="Session difficulty"
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as NonNullable<WorkoutSessionRecord['perceivedDifficulty']>)
                  }
                >
                  <option value="easy">Easy (room to progress)</option>
                  <option value="moderate">Moderate (on target)</option>
                  <option value="hard">Hard (high effort)</option>
                  <option value="very_hard">Very Hard (prioritize recovery)</option>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-muted">Session Notes</label>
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
        <div className="min-w-0 lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-3">
            <CardTitle>3D Form Preview</CardTitle>
            <p className="text-sm font-medium">
              {currentItem.targetSets} sets × {currentItem.targetReps}
              {currentExercise.movementPattern === 'core_stability' ? 's hold' : ' reps'}
              {' · '}
              {currentExercise.equipment.map((name) => name.replaceAll('_', ' ')).join(', ') || 'Bodyweight'}
            </p>
            <SimulationCanvas
              key={activeWorkout.sessionId}
              queueIndex={activeWorkout.currentExerciseIndex}
              exercise={currentExercise}
              compact
              setKey={setNumber}
              holdSeconds={
                Number.isInteger(repsInput) && repsInput > 0 && repsInput <= 3600
                  ? repsInput
                  : currentItem.targetReps
              }
              suspended={
                activeWorkout.isPaused ||
                !!activeWorkout.pendingAdvance ||
                activeWorkout.restRunning ||
                (currentDone && !activeWorkout.reviewingCompleted)
              }
            />
            <ol className="list-decimal pl-5 text-sm leading-relaxed text-muted">
              {currentExercise.instructions.map((instruction) => (
                <li key={instruction}>{instruction}</li>
              ))}
            </ol>
            <p className="text-sm">
              <strong>Breathing:</strong> {currentExercise.breathingGuidance}
            </p>
            <p className="text-xs text-muted">Primary muscles: {currentExercise.primaryMuscles.join(', ')}</p>
            <p className="text-xs text-muted">
              Secondary muscles: {currentExercise.secondaryMuscles.join(', ') || 'None'}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
