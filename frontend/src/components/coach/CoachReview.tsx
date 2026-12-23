import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Primitives';
import { EXERCISE_MAP } from '@/data/exercises';
import { previewWorkout, targetLabel, type WorkoutRequest } from '@/engine/coachWorkout';
import type { CoachContext } from '@/engine/coachContext';
import { useAppStore } from '@/store/useAppStore';
import type { CoachAction, WorkoutDay } from '@/types/fitness';
import { localDay } from '@/lib/deviceData';

export type Review = WorkoutRequest | Extract<CoachAction, { kind: 'schedule' }> | { kind: 'clear' };
export type Applied = { description: string; undo: () => boolean };

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="coach-review-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="m-auto max-h-[90dvh] w-[min(560px,94vw)] rounded-2xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/70"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-panel px-5 py-3">
        <h2 id="coach-review-title" className="section-heading">
          {title}
        </h2>
        <button type="button" aria-label="Close preview" className="icon-button" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="space-y-4 p-5 text-sm">{children}</div>
    </dialog>
  );
}

type Props = {
  ctx: CoachContext;
  review: Review;
  close: () => void;
  applied: (edit: Applied) => void;
  clear: () => void;
};

function Schedule({
  ctx,
  review,
  close,
  applied,
}: Props & { review: Extract<Review, { kind: 'schedule' }> }) {
  const plan = ctx.plan;
  const days = plan?.days ?? [];
  const [from, setFrom] = useState(review.from ?? ctx.upcoming[0]?.day.dayName ?? ctx.weekday);
  const [to, setTo] = useState(
    review.to ??
      days.find((d) => d.dayName !== from && d.isRestDay)?.dayName ??
      days.find((d) => d.dayName !== from)?.dayName,
  );
  const [error, setError] = useState('');
  const a = days.findIndex((d) => d.dayName === from),
    b = days.findIndex((d) => d.dayName === to);
  const next = days.slice();
  const valid =
    !!plan && days.length === 7 && a >= 0 && b >= 0 && a !== b && !(days[a].isRestDay && days[b].isRestDay);
  if (valid) [next[a], next[b]] = [next[b], next[a]];
  const save = () => {
    if (!valid || !plan) return;
    const before = days.map((d) => d.id),
      after = next.map((d) => d.id);
    const reorder = (previous: string[], replacement: string[]) => {
      const state = useAppStore.getState();
      return state.profile?.id === ctx.profile.id && state.reorderSchedule(plan.id, previous, replacement);
    };
    if (!reorder(before, after)) return setError('Plan changed. Close this preview and try again.');
    applied({ description: from + ' and ' + to + ' exchanged.', undo: () => reorder(after, before) });
  };
  return (
    <Dialog title="Review weekly schedule" close={close}>
      <p className="text-muted">
        Exchange two days in {plan?.name}. This affects the repeating week, not your history or a workout in
        progress.
      </p>
      <div className="flex items-end gap-2">
        {(['From', 'To'] as const).map((label, i) => (
          <label key={label} className="flex-1">
            {label}
            <Select
              aria-label={label + ' day'}
              value={i ? to : from}
              className="mt-1"
              onChange={(e) => (i ? setTo : setFrom)(e.target.value)}
            >
              {days.map((day) => (
                <option key={day.id} value={day.dayName}>
                  {day.dayName}
                </option>
              ))}
            </Select>
          </label>
        ))}
      </div>
      <ol aria-label="Proposed week" className="divide-y divide-line">
        {next.map((d, i) => (
          <li
            key={d.id}
            className={'flex gap-4 py-2 ' + (valid && [a, b].includes(i) ? 'text-accent' : 'text-muted')}
          >
            <span className="w-10 shrink-0 font-semibold">{days[i].dayName}</span>
            {d.isRestDay ? 'Recovery' : d.title}
          </li>
        ))}
      </ol>
      {!valid && <p>Choose two different days, including at least one training day.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button disabled={!valid} onClick={save}>
          Confirm schedule
        </Button>
      </div>
    </Dialog>
  );
}

const targets = (day: WorkoutDay) =>
  JSON.stringify(
    day.exercises.map((item) => [item.exerciseId, item.sets, item.targetReps, item.restSeconds]),
  );
function Workout({ ctx, review, close, applied }: Props & { review: WorkoutRequest }) {
  const navigate = useNavigate();
  const [selection, setSelection] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const preview = useMemo(() => previewWorkout(ctx, review, selection), [ctx, review, selection]);
  const active = useAppStore((s) => s.activeWorkout);
  const [opened] = useState(localDay);
  const staleMessage = 'Your plan or check-in changed. Close this preview and review it again.';
  if (active)
    return (
      <Dialog title="Workout in progress" close={close}>
        <p>Resume {active.title}. Your logged sets and rest timer will be preserved.</p>
        <Button onClick={() => navigate('/workout-session/' + active.sessionId)}>Resume workout</Button>
      </Dialog>
    );
  if (!('day' in preview))
    return (
      <Dialog title="Workout preview" close={close}>
        <p role="status">{preview.error}</p>
        {Object.keys(selection).length > 0 && <Button onClick={() => setSelection({})}>Reset swaps</Button>}
        <Button variant="outline" onClick={close}>
          Close
        </Button>
      </Dialog>
    );
  const { day, planId, original, baseline, changes, options } = preview;
  function isCurrent() {
    const state = useAppStore.getState();
    const plan = state.workoutPlans.find((p) => p.isActive);
    return (
      state.isAuthenticated &&
      state.profile === ctx.profile &&
      !state.activeWorkout &&
      opened === localDay() &&
      plan === ctx.plan
    );
  }
  function start() {
    if (!isCurrent()) return setError(staleMessage);
    const id = useAppStore.getState().startWorkoutSession(day, planId);
    navigate('/workout-session/' + id);
  }
  function saveSwaps() {
    if (!planId || !changes.length || !isCurrent()) return setError(staleMessage);
    useAppStore.getState().updatePlanDay(planId, baseline);
    applied({
      description: 'Substitutions saved for ' + day.dayName + '.',
      undo: () => {
        const state = useAppStore.getState();
        const current = state.workoutPlans
          .find((p) => p.id === planId && p.isActive)
          ?.days.find((d) => d.id === day.id);
        if (
          !state.isAuthenticated ||
          state.profile?.id !== ctx.profile.id ||
          !current ||
          targets(current) !== targets(baseline)
        )
          return false;
        state.updatePlanDay(planId, { ...original, dayName: current.dayName, dayIndex: current.dayIndex });
        return true;
      },
    });
  }
  return (
    <Dialog title="Workout preview" close={close}>
      <div>
        <h3 className="text-base font-semibold">
          {planId ? day.dayName + ' · ' : ''}
          {day.title}
        </h3>
        <p className="mt-1 text-muted">
          About {day.estimatedMinutes} min · {day.exercises.length} exercises ·{' '}
          {review.reduced || ctx.readiness === 'reduced' || ctx.programWeek === 4
            ? 'Lighter targets'
            : 'Standard readiness'}
        </p>
        {planId && day.dayName !== ctx.weekday && (
          <p className="mt-2">This is scheduled for {day.dayName}. Starting now will train it early.</p>
        )}
        <p className="mt-2 text-xs text-muted">{day.warmupGuidance}</p>
      </div>
      <ol className="space-y-3">
        {day.exercises.map((item, index) => {
          const ex = EXERCISE_MAP[item.exerciseId],
            choices = options[index].choices;
          const changed = original.exercises[index].exerciseId !== item.exerciseId;
          return (
            <li key={index} className="rounded-xl border border-line bg-canvas p-3">
              <div className="flex items-center justify-between gap-2">
                <strong>
                  {index + 1}. {ex.name}
                </strong>
                <span className="shrink-0 font-medium text-accent">{targetLabel(item)}</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {ex.equipment.join(' + ').replaceAll('_', ' ')} · {item.restSeconds}s rest
              </p>
              {changed && (
                <p className="mt-1 text-xs">
                  Replaces {EXERCISE_MAP[original.exercises[index].exerciseId].name}
                </p>
              )}
              {(ctx.programWeek > 0 || review.reduced || ctx.readiness === 'reduced') && (
                <p className="mt-1 text-xs text-muted">{item.progressionNote}</p>
              )}
              {choices.length > 1 && (
                <label className="mt-2 flex items-center gap-2">
                  <ArrowRightLeft size={16} className="shrink-0 text-muted" />
                  <Select
                    aria-label={'Exercise ' + (index + 1) + ' replacement'}
                    className="h-10 bg-panel text-xs"
                    value={item.exerciseId}
                    onChange={(e) => setSelection({ ...selection, [index]: e.target.value })}
                  >
                    {choices.map((option) => (
                      <option key={option.exerciseId} value={option.exerciseId}>
                        {EXERCISE_MAP[option.exerciseId].name}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted">Starting uses these targets once. It does not overwrite your plan.</p>
      {changes.length > 0 && planId && (
        <details className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer font-medium">Save substitutions to my weekly plan</summary>
          <p className="mt-2 text-xs">
            Replaces these movements on {day.dayName} every week. Check-in reductions are not saved.
          </p>
          {changes.map((change) => (
            <p className="my-2 text-xs" key={change}>
              {change}
            </p>
          ))}
          <Button variant="outline" onClick={saveSwaps}>
            Confirm substitutions
          </Button>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="sticky -bottom-px -mx-5 -mb-5 flex flex-wrap justify-end gap-2 border-t border-line bg-panel px-5 py-3">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button onClick={start}>
          <Play size={16} />
          Confirm &amp; start
        </Button>
      </div>
    </Dialog>
  );
}

export function CoachReview(props: Props) {
  const { review, close, clear } = props;
  if (review.kind === 'schedule') return <Schedule {...props} review={review} />;
  if (review.kind === 'workout') return <Workout {...props} review={review} />;
  return (
    <Dialog title="Clear this conversation?" close={close}>
      <p>
        This permanently removes this conversation from this device and its linked FitSim server thread, if
        any. Workouts and plans are not affected.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button variant="danger" onClick={clear}>
          Delete conversation
        </Button>
      </div>
    </Dialog>
  );
}
