import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  Copy,
  Dumbbell,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EXERCISE_MAP } from '@/data/exercises';
import { coachContext, WEEKDAYS, type CoachContext } from '@/engine/coachContext';
import { type Readiness } from '@/engine/program';
import { useDeviceData } from '@/lib/useDeviceData';
import { useReadiness } from '@/lib/useReadiness';
import { useAppStore } from '@/store/useAppStore';
import type { AiMessage, CoachAction, UserProfile } from '@/types/fitness';
import { CoachReview, type Applied, type Review } from '@/components/coach/CoachReview';
import { useCoachChat } from '@/components/coach/useCoachChat';

const ideas = [
  { label: 'Plan my workout', hint: 'What should I train today?', icon: Dumbbell },
  { label: 'Check my progress', hint: 'Summarize my progress this week', icon: ChartNoAxesColumn },
  { label: 'Find a replacement', hint: 'I don’t have a bench today', icon: ArrowRight },
  { label: 'Learn a movement', hint: 'Show me how to squat', icon: Box },
];

function CoachMark({ large = false }: { large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        'inline-flex shrink-0 items-center justify-center rounded-full border border-accent/25 bg-accent/10 text-accent ' +
        (large ? 'h-16 w-16' : 'h-8 w-8')
      }
    >
      <svg
        width={large ? 38 : 20}
        height={large ? 38 : 20}
        viewBox="0 0 36 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <path d="M3 16v4m5-10v16m5-12v8m5-17v26m5-20v14m5-17v20m5-12v4" />
      </svg>
    </span>
  );
}

function Action({ action, open }: { action: CoachAction; open: (review: Review) => void }) {
  const active = useAppStore((s) => s.activeWorkout);
  const style =
    'inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-ink hover:border-accent/60';
  if (action.kind === 'exercise') {
    const ex = EXERCISE_MAP[action.exerciseId];
    if (!ex) return null;
    return (
      <div className="flex flex-wrap gap-2">
        {ex.animationAsset.assetStatus === 'glb_ready' && (
          <Link className={style} to={'/simulation/' + ex.id}>
            <Box size={15} className="text-accent" />
            View in 3D
          </Link>
        )}
        <Link className={style} to={'/exercise/' + ex.id}>
          Exercise guide <ArrowUpRight size={15} />
        </Link>
      </div>
    );
  }
  if (action.kind === 'progress' || action.kind === 'planner')
    return (
      <Link className={style} to={action.kind === 'progress' ? '/progress' : '/workout-planner'}>
        {action.kind === 'progress' ? 'View progress' : 'Open planner'} <ArrowUpRight size={15} />
      </Link>
    );
  if (active && action.kind !== 'schedule')
    return (
      <Link className={style} to={'/workout-session/' + active.sessionId}>
        Resume workout <Play size={14} />
      </Link>
    );
  if (action.kind !== 'workout' && action.kind !== 'schedule') return null;
  return (
    <button type="button" className={style} onClick={() => open(action)}>
      {action.kind === 'workout' ? 'Review workout' : 'Review schedule'}{' '}
      <ArrowRight size={15} className="text-accent" />
    </button>
  );
}

function Bubble({ msg, open }: { msg: AiMessage; open: (review: Review) => void }) {
  const [copied, setCopied] = useState('');
  if (msg.role === 'user')
    return (
      <div className="flex justify-end">
        <p className="max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent px-4 py-3 text-sm font-medium leading-relaxed text-zinc-950 [overflow-wrap:anywhere]">
          {msg.content}
        </p>
      </div>
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopied('Copied');
    } catch {
      setCopied('Select the text to copy');
    }
  };
  return (
    <article className="flex items-start gap-3">
      <CoachMark />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-x-2 text-xs">
          <span className="font-semibold text-ink">FitSim Coach</span>
          <span className="text-muted">
            · {msg.source === 'gemini' ? 'Gemini' : msg.source === 'local' ? 'On device' : 'Offline guidance'}
          </span>
        </div>
        <div
          className={
            'text-sm leading-6 [overflow-wrap:anywhere] ' +
            (msg.safetyFlagged ? 'rounded-xl border border-amber-500/40 bg-amber-500/10 p-3' : '')
          }
        >
          {msg.content.split('\n').map((line, i) => (
            <p key={i} className={line.length ? 'min-h-5' : 'h-3'}>
              {line
                .replace(/^#{1,4} /, '')
                .replace(/^[-*] /, '• ')
                .split(/(\*\*[^*]+\*\*)/)
                .map((part, j) => (j % 2 ? <strong key={j}>{part.slice(2, -2)}</strong> : part))}
            </p>
          ))}
        </div>
        {msg.action && !msg.safetyFlagged && <Action action={msg.action} open={open} />}
        <button
          type="button"
          onClick={copy}
          className="flex min-h-8 items-center gap-1.5 text-xs text-muted hover:text-ink"
          aria-label="Copy response"
        >
          {copied === 'Copied' ? <Check size={14} /> : <Copy size={14} />}
          <span aria-live="polite">{copied || 'Copy'}</span>
        </button>
      </div>
    </article>
  );
}

function CheckIn({ ctx, change }: { ctx: CoachContext; change: (r: Readiness) => void }) {
  return (
    <div
      className="flex gap-1 rounded-xl border border-line bg-canvas p-1"
      role="group"
      aria-label="Today's readiness"
    >
      {(
        [
          ['normal', 'Ready'],
          ['reduced', 'Go lighter'],
          ['rest', 'Rest'],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={ctx.readiness === value}
          onClick={() => change(value)}
          className={
            'min-h-10 flex-1 whitespace-nowrap rounded-lg px-2 text-xs font-semibold ' +
            (ctx.readiness === value ? 'bg-accent text-zinc-950' : 'text-muted hover:text-ink')
          }
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Sidebar({
  ctx,
  open,
  change,
}: {
  ctx: CoachContext;
  open: (v: Review) => void;
  change: (r: Readiness) => void;
}) {
  const active = useAppStore((s) => s.activeWorkout);
  const { today, week, upcoming, plan } = ctx;
  const rest = ctx.readiness === 'rest' || today?.isRestDay;
  const focus =
    active?.title ??
    (ctx.doneToday ? 'Workout complete' : rest ? 'Recovery day' : (today?.title ?? 'Plan your session'));
  return (
    <aside className="min-w-0 space-y-4" aria-label="Your coaching context">
      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="photo-panel flex min-h-44 flex-col justify-end rounded-none p-5">
          <img
            src={rest && !active ? '/images/training.jpg' : '/images/dumbbell-training.jpg'}
            alt=""
            className="object-center opacity-75"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 to-black/10" />
          <p className="eyebrow text-accent">{active ? 'In progress' : 'Today · ' + ctx.weekday}</p>
          <h2 className="mt-2 text-xl font-semibold [overflow-wrap:anywhere]">{focus}</h2>
          <p className="mt-1 text-xs text-zinc-200">
            {active
              ? active.loggedSets.length + ' sets logged'
              : rest || ctx.doneToday
                ? upcoming.length
                  ? 'Next on plan: ' + upcoming[0].day.dayName + ' · ' + upcoming[0].day.title
                  : 'No upcoming workout'
                : today
                  ? today.exercises.length + ' exercises on your plan'
                  : 'Choose a workout that fits your day.'}
          </p>
        </div>
        <div className="space-y-3 p-4">
          <div className="hidden space-y-2 lg:block">
            <h3 className="text-sm font-medium">How do you feel today?</h3>
            <CheckIn ctx={ctx} change={change} />
          </div>
          {active ? (
            <Link
              to={'/workout-session/' + active.sessionId}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-zinc-950"
            >
              Resume workout <Play size={15} />
            </Link>
          ) : (rest || ctx.doneToday) && plan ? (
            <Button className="w-full" variant="secondary" onClick={() => open({ kind: 'schedule' })}>
              <CalendarDays size={16} />
              Review schedule
            </Button>
          ) : ctx.readiness === 'rest' ? (
            <Link to="/workout-planner" className="section-link">
              View planner
            </Link>
          ) : (
            <Button className="w-full" variant="secondary" onClick={() => open({ kind: 'workout' })}>
              Preview workout <ArrowRight size={15} />
            </Button>
          )}
        </div>
      </div>
      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">This week</h2>
          <Link className="section-link flex items-center gap-1 text-xs" to="/progress">
            Progress <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="grid grid-cols-7 gap-1.5" aria-label="Weekly training schedule">
          {WEEKDAYS.map((day) => {
            const scheduled = plan?.days.find((d) => d.dayName === day);
            const training = scheduled && !scheduled.isRestDay;
            return (
              <span
                key={day}
                aria-current={ctx.weekday === day ? 'date' : undefined}
                title={day + ': ' + (scheduled?.title || 'Unscheduled')}
                className={
                  'flex h-12 flex-col items-center justify-center gap-1.5 rounded-lg border text-xs ' +
                  (ctx.weekday === day
                    ? 'border-accent/60 bg-accent/10 text-accent'
                    : 'border-transparent bg-raised text-muted')
                }
              >
                {day.slice(0, 1)}
                <span className={'h-1.5 w-1.5 rounded-full ' + (training ? 'bg-accent' : 'bg-muted/30')} />
                <span className="sr-only">
                  {day}: {training ? scheduled.title : 'No training scheduled'}
                </span>
              </span>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Scheduled
          </span>
          {plan && (
            <button onClick={() => open({ kind: 'schedule' })} className="min-h-8 hover:text-ink">
              Edit schedule
            </button>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-1 border-t border-line pt-4">
          {[
            [week.sessions, 'Sessions'],
            [week.sets, 'Sets'],
            [week.minutes, 'Minutes'],
          ].map(([n, label]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">
          {ctx.profile.isDemoMode ? 'Includes sample history. ' : ''}Completed workouts only.
        </p>
      </section>
    </aside>
  );
}

function Workspace({ profile }: { profile: UserProfile }) {
  const { workoutPlans, sessions, coachMessages, backendSyncStatus } = useAppStore();
  const plan = workoutPlans.find((p) => p.isActive);
  const { data } = useDeviceData();
  const { readiness, setReadiness, date } = useReadiness(profile.id);
  const programWeek = plan ? (data.programWeeks?.[plan.id] ?? 0) : 0;
  const ctx = useMemo(
    () => coachContext(profile, plan, sessions, programWeek, readiness),
    [profile, plan, sessions, programWeek, readiness, date],
  );
  const { loading, send, error, clear } = useCoachChat(ctx);
  const [input, setInput] = useState('');
  const [review, open] = useState<Review>();
  const [edit, setEdit] = useState<Applied>();
  const [notice, setNotice] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const messages = coachMessages.filter((m) => m.id !== 'demo-coach-welcome');
  const empty = !messages.length;
  useEffect(() => {
    const el = log.current;
    if (!el || !el.lastElementChild) return;
    const latest = el.lastElementChild;
    el.scrollTop =
      latest.clientHeight > el.clientHeight - 32
        ? el.scrollTop + latest.getBoundingClientRect().top - el.getBoundingClientRect().top - 16
        : el.scrollHeight;
  }, [messages.length, loading]);
  const submit = (text: string) => {
    if (loading || !text.trim() || text.trim().length > 2000) return;
    if (text === input) setInput('');
    setNotice('');
    void send(text);
  };
  const close = () => open(undefined);
  const undo = () => {
    if (!edit) return;
    setNotice(
      edit.undo()
        ? 'Change undone.'
        : 'Plan changed since this edit. Review the current schedule before editing again.',
    );
    setEdit(undefined);
  };
  return (
    <div className="mx-auto max-w-[1240px] space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-heading">AI Fitness Coach</h1>
          <p className="mt-1 text-sm capitalize text-muted">
            {profile.fitnessGoal.replaceAll('_', ' ')} · {profile.experienceLevel}
            {programWeek ? ' · Week ' + programWeek : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-2 text-xs text-muted">
          <ShieldCheck size={15} className="text-accent" />
          {profile.isDemoMode
            ? 'Demo · On device'
            : backendSyncStatus === 'offline'
              ? 'Saved on device'
              : 'Personalized coaching'}
        </div>
      </header>
      {(edit || notice || error) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm"
        >
          <span>{error || edit?.description || notice}</span>
          {edit && (
            <Button variant="outline" size="sm" onClick={undo}>
              Undo
            </Button>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,30%)]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="lg:hidden">
            <CheckIn ctx={ctx} change={setReadiness} />
          </div>
          <section
            aria-label="Coach chat"
            className="flex h-[clamp(400px,calc(100dvh-328px),720px)] min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel lg:h-[clamp(510px,calc(100dvh-245px),820px)]"
          >
            <div className="flex min-h-14 items-center justify-between gap-2 border-b border-line px-4 sm:px-6">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles size={17} className="text-accent" />
                Coach chat
              </span>
              <button
                className="flex min-h-11 items-center gap-1.5 text-xs text-muted hover:text-ink disabled:opacity-40"
                onClick={() => open({ kind: 'clear' })}
                disabled={loading || empty}
              >
                <Trash2 size={14} />
                Clear chat
              </button>
            </div>
            <div
              ref={log}
              role="log"
              aria-live="polite"
              aria-label="Coach conversation"
              className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 sm:p-6"
            >
              {empty ? (
                <div className="mx-auto flex min-h-full max-w-[580px] flex-col items-center justify-center gap-4">
                  <div className="hidden sm:block">
                    <CoachMark large />
                  </div>
                  <div className="text-center">
                    <h2 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">
                      How can I help, {profile.fullName.trim().split(/\s+/)[0] || 'athlete'}?
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      Ask about your routine, technique or recent workouts.
                    </p>
                  </div>
                  <div className="grid w-full grid-cols-2 gap-2 sm:mt-3 sm:gap-3">
                    {ideas.map(({ label, hint, icon: Icon }) => (
                      <button
                        type="button"
                        key={label}
                        onClick={() => submit(hint)}
                        className="group min-w-0 rounded-xl border border-line bg-raised p-3 text-left transition-colors hover:border-accent/50 sm:p-4"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <Icon size={18} className="text-accent" />
                          <ArrowUpRight size={15} className="text-muted group-hover:text-ink" />
                        </div>
                        <div className="text-sm font-medium">{label}</div>
                        <div className="mt-1 hidden text-xs text-muted sm:block">{hint}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => <Bubble key={msg.id} msg={msg} open={open} />)
              )}
              {loading && (
                <p role="status" className="flex items-center gap-2 text-sm text-muted">
                  <CoachMark />
                  Checking your question…
                </p>
              )}
            </div>
            <div className="space-y-2 p-3 pt-1 sm:p-5 sm:pt-2">
              <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Quick requests">
                {[
                  ['30 min at home', 'Create a 30-minute home workout'],
                  ['Easier session', 'Make this workout easier'],
                  ['My schedule', 'Change my training schedule'],
                  ['Progress', 'Show my progress'],
                ].map(([label, prompt]) => (
                  <button
                    type="button"
                    key={label}
                    disabled={loading}
                    onClick={() => submit(prompt)}
                    className={
                      'min-h-9 shrink-0 rounded-full border border-line px-2 text-xs font-medium text-muted hover:border-accent/50 hover:text-ink sm:px-3 ' +
                      (label === 'Progress' ? 'hidden sm:block' : '')
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(input);
                }}
                className="flex items-end gap-2 rounded-2xl border border-line bg-canvas p-2 focus-within:border-accent/60"
              >
                <textarea
                  rows={Math.min(4, input.split('\n').length)}
                  maxLength={2000}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      submit(input);
                    }
                  }}
                  placeholder="Ask your AI trainer..."
                  aria-label="Message your coach"
                  className="min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2 py-3 text-sm leading-5 text-ink placeholder:text-muted focus-visible:outline-none"
                />
                <Button
                  type="submit"
                  aria-label="Send message"
                  size="icon"
                  disabled={loading || !input.trim()}
                >
                  <ArrowUp size={20} />
                </Button>
              </form>
            </div>
          </section>
          <details className="text-xs leading-relaxed text-muted">
            <summary className="cursor-pointer">Coaching limits &amp; privacy</summary>
            <p className="mt-2">
              Educational guidance only, not medical advice. Stop if you feel pain. Plan previews and reports
              run on this device.{' '}
              {profile.isDemoMode
                ? 'Demo chat stays local and includes sample data.'
                : 'Other questions may use Gemini with your training profile, recent sets and conversation. Do not include private medical details.'}
            </p>
          </details>
        </div>
        <Sidebar ctx={ctx} open={open} change={setReadiness} />
      </div>
      {review && (
        <CoachReview
          ctx={ctx}
          review={review}
          close={close}
          applied={(result) => {
            setNotice('');
            setEdit(result);
            close();
          }}
          clear={() => {
            close();
            void clear();
          }}
        />
      )}
    </div>
  );
}

export function AiCoachPage() {
  const profile = useAppStore((s) => s.profile);
  return profile ? <Workspace key={profile.id} profile={profile} /> : null;
}
