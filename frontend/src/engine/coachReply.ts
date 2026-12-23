import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import type { AiMessage, EquipmentType, Exercise } from '@/types/fitness';
import { exerciseReport, progressReport, WEEKDAYS, type CoachContext } from './coachContext';
import { eligibleForProfile, previewWorkout, type WorkoutRequest } from './coachWorkout';
import { weeks } from './program';

type Reply = Pick<AiMessage, 'content' | 'safetyFlagged' | 'action'>;
const aliases: Record<string, string> = {
  squat: 'barbell-squat',
  squats: 'barbell-squat',
  squatting: 'barbell-squat',
  pushup: 'push-up',
  pushups: 'push-up',
  'push ups': 'push-up',
  'bench pressing': 'bench-press',
  'bench presses': 'bench-press',
  'biceps curl': 'bicep-curl',
  'biceps curls': 'bicep-curl',
  'bicep curls': 'bicep-curl',
  'dumbbell curls': 'bicep-curl',
  'dumbbell curl': 'bicep-curl',
  'pull ups': 'pull-up',
  pullup: 'pull-up',
  pullups: 'pull-up',
  rdl: 'romanian-deadlift',
  lunge: 'lunges',
  'leg raise': 'leg-raises',
  crunch: 'crunches',
  planks: 'plank',
  bench: 'bench-press',
};
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const phrases = [...EXERCISES.map((ex) => [normalize(ex.name), ex.id]), ...Object.entries(aliases)].sort(
  (a, b) => b[0].length - a[0].length,
);
export function mentionedExercise(text: string) {
  const question = ' ' + normalize(text) + ' ';
  const phrase = phrases.find(([name]) => question.includes(' ' + name + ' '));
  return phrase ? EXERCISE_MAP[phrase[1]] : undefined;
}

export function safetyResponse(text: string): Reply | undefined {
  if (/\b(pain\w*|sharp|injur\w*|swollen|hurt\w*|numb\w*|dizz\w*|faint\w*|tingling)\b/i.test(text))
    return {
      safetyFlagged: true,
      content:
        'Stop the activity. Do not train through pain or concerning symptoms. Seek assessment from a qualified healthcare professional before resuming.',
    };
  if (
    /\b(prescrib\w*|dosage|diagnos\w*|steroid\w*|anabolic|starv\w*|500[ -]calorie\w*|crash diet\w*)\b/i.test(
      text,
    )
  )
    return {
      safetyFlagged: true,
      content:
        'I can explain training, but I can’t diagnose, prescribe or recommend extreme diets. Please speak with a qualified healthcare professional.',
    };
}

function excludedEquipment(q: string): EquipmentType[] {
  const excluded: EquipmentType[] = [];
  const items = ['bench', 'barbell', 'dumbbell', 'cable', 'machine', 'pullup_bar'] as const;
  // Keep a negative constraint across lists such as "without a bench or dumbbells".
  const negatives = q.matchAll(
    /\b(?:no|without|dont have|do not have|dont own|lack|missing|cannot use|cant use) (?:access to )?((?:(?:a |any |the )?(?:bench|barbell|dumbbell|cable|machine|pull ?up bar)s?\b(?: (?:and |or )?)?)+)/g,
  );
  for (const [, list] of negatives) {
    for (const item of items) {
      const noun = item === 'pullup_bar' ? 'pull ?up bar' : item;
      if (new RegExp('\\b' + noun + 's?\\b').test(list) && !excluded.includes(item)) excluded.push(item);
    }
  }
  return excluded;
}

export function guideReply(ex: Exercise, ctx: CoachContext): Reply {
  const allowed = eligibleForProfile(ex.id, ctx.profile);
  return {
    action: { kind: 'exercise', exerciseId: ex.id },
    content: [
      '**' + ex.name + '** · ' + ex.primaryMuscles.join(', '),
      allowed ? '' : 'Guide only: this exercise is outside your equipment or profile filters.',
      ...ex.instructions.map((step, i) => i + 1 + '. ' + step),
      '**Breathing:** ' + ex.breathingGuidance,
      ex.commonMistakes.length ? '**Watch for:** ' + ex.commonMistakes[0] : '',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

function alternatives(ctx: CoachContext, ex: Exercise, exclude: EquipmentType[], q: string): Reply {
  const equipment = ctx.profile.availableEquipment.filter((item) => !exclude.includes(item));
  const candidates = EXERCISES.filter(
    (other) =>
      other.id !== ex.id &&
      (other.movementPattern === ex.movementPattern ||
        ex.primaryMuscles.some((m) => other.primaryMuscles.includes(m))) &&
      eligibleForProfile(other.id, { ...ctx.profile, availableEquipment: equipment }) &&
      (!q.includes('dumbbell') || exclude.includes('dumbbell') || other.equipment.includes('dumbbell')) &&
      (!q.includes('bodyweight') || other.isBodyweight),
  );
  const scheduled = ctx.upcoming.some(({ day }) => day.exercises.some((e) => e.exerciseId === ex.id));
  const workout = { kind: 'workout', swap: ex.id, exclude } as const;
  const preview = scheduled ? previewWorkout(ctx, workout) : undefined;
  const chosen =
    preview && 'day' in preview
      ? preview.baseline.exercises[preview.original.exercises.findIndex((item) => item.exerciseId === ex.id)]
      : undefined;
  const canSwap = chosen && candidates.some((c) => c.id === chosen.exerciseId);
  return {
    content: candidates.length
      ? 'Options for **' +
        ex.name +
        '** based on your equipment and profile:\n' +
        candidates
          .map(
            (other) =>
              '• ' +
              other.name +
              ' — ' +
              (ex.movementPattern === other.movementPattern
                ? 'same movement pattern'
                : 'shared main muscles') +
              ' · ' +
              other.equipment.join(' + '),
          )
          .join('\n') +
        (canSwap
          ? '\nReview the proposed swap. Nothing has changed yet.'
          : '\nThese are guide options, not a change to your schedule.')
      : 'I couldn’t find a matching alternative to ' +
        ex.name +
        ' for these constraints. I won’t substitute an unrelated movement.',
    action: canSwap
      ? workout
      : candidates.length
        ? { kind: 'exercise', exerciseId: candidates[0].id }
        : { kind: 'planner' },
  };
}

export function localReply(
  text: string,
  ctx: CoachContext,
  active: boolean,
  previous?: Exercise,
  lastWorkout?: WorkoutRequest,
): Reply | undefined {
  const safety = safetyResponse(text);
  if (safety) return safety;
  const q = normalize(text);
  const explicit = mentionedExercise(text);
  const ex =
    explicit ??
    (/\b(it|that|this|instead|those|alternative|alternatives|last time)\b/.test(q) ? previous : undefined);
  const exclude = excludedEquipment(q);
  const reduced = /\b(light|lighter|easy|easier|reduced|tired|fatigued|low energy|shorter|reduce)\b/.test(q);
  const only = q.match(
    /\b(?:only (?:have |have access to |using |use )?|just (?:have |using )?)(?:a pair of |a )?(dumbbell|barbell|cable|machine)s?\b|\b(dumbbell|barbell|cable|machine)s? only\b/,
  );
  const singleEquipment = (only?.[1] ?? only?.[2]) as EquipmentType | undefined;
  const home = !singleEquipment && /\b(home|bodyweight|body weight|no equipment|without equipment)\b/.test(q);
  const time = q.match(/\b(\d+)\s*(minutes?|mins?|m)\b/);
  const report =
    /\b(progress|history|personal (?:records?|best)|prs?|stats|report|last workout|last session|last time|best set|last sets?|how did i do|how many (?:reps |sets )?(?:have i|did i)|how much did|summari[sz]e|consistency|missed)\b/.test(
      q,
    );
  if (report)
    return { content: ex ? exerciseReport(ctx, ex.id) : progressReport(ctx), action: { kind: 'progress' } };
  if (
    /\b(reschedule|schedule|rearrange|move|switch|swap|change)\b/.test(q) &&
    /\b(schedule|reschedule|days?|mon(day)?|tue(sday)?|wed(nesday)?|thu(rsday)?|fri(day)?|sat(urday)?|sun(day)?)\b/.test(
      q,
    )
  ) {
    if (!ctx.plan)
      return { content: 'Create a plan before rearranging the week.', action: { kind: 'planner' } };
    const days = (
      q.match(
        /\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/g,
      ) ?? []
    ).map((word) => WEEKDAYS.find((d) => word.startsWith(d.toLowerCase())));
    return {
      content:
        'Review the weekly schedule for **' +
        ctx.plan.name +
        '**. You can exchange two days without losing the exercises or past sessions.',
      action: { kind: 'schedule', from: days[0], to: days[1] },
    };
  }
  // Resolve the direction before looking for a single catalog name in the entire question.
  const swap = q.match(/\b(?:replace|swap|switch) (.+?) (?:with|for|to) (.+)/);
  if (active && (swap || /\b(replace|swap|substitute)\b/.test(q))) {
    return {
      content:
        'Use the replacement control in your active workout. Your logged sets and saved plan stay intact.',
      action: { kind: 'resume' },
    };
  }
  if (swap) {
    const source =
      mentionedExercise(swap[1]) ?? (['it', 'this', 'that'].includes(swap[1]) ? previous : undefined);
    const destination = mentionedExercise(swap[2]);
    if (source && destination) {
      if (source.id === destination.id)
        return { content: 'Those names refer to the same exercise. Choose a different replacement.' };
      const request: WorkoutRequest = {
        kind: 'workout',
        swap: source.id,
        replacement: destination.id,
        exclude,
      };
      const preview = previewWorkout(ctx, request);
      if (!('day' in preview)) return { content: preview.error, action: { kind: 'planner' } };
      return {
        content:
          '**' +
          preview.day.dayName +
          ' · ' +
          preview.day.title +
          '**\n' +
          preview.changes.join('\n') +
          '\nReview the proposed swap. Nothing has changed yet.',
        action: request,
      };
    }
    if (!source || !/\b(dumbbells?|body ?weight|no equipment)\b/.test(swap[2]))
      return {
        content:
          'I couldn’t match both movements. Use the exercise names from your library or ask for alternatives.',
      };
  }
  if (ex && /\b(alternatives?|replace|swap|substitute|instead)\b/.test(q))
    return alternatives(ctx, ex, exclude, q);
  if (ex && /\b(show|demonstrate|3d|demo|watch)\b/.test(q) && !exclude.length) return guideReply(ex, ctx);
  if (/\b(recovery day|rest day|need to rest|take a break)\b/.test(q)) {
    return {
      content: 'Use the Rest check-in to pause workout suggestions. Your saved schedule stays unchanged.',
      action: { kind: 'planner' },
    };
  }
  // A question about a lift or rest interval is not a request to start a session.
  const workoutIntent =
    /\b(workouts?|train|training today|do today|on today|todays|next session|active plan|my plan|resume|start|readiness)\b/.test(
      q,
    );
  if (
    !workoutIntent &&
    !exclude.length &&
    /\b(form|technique|breath\w*|how to|how do i|how many|how long|rest between)\b/.test(q)
  )
    return undefined;
  if (exclude.length || time || home || singleEquipment || reduced || workoutIntent) {
    if (active)
      return {
        content:
          'You already have a workout in progress. Resume it without replacing the sets you’ve logged.',
        action: { kind: 'resume' },
      };
    if (ctx.readiness === 'rest')
      return {
        content:
          'Recovery is selected. Your plan is unchanged. Switch your check-in when you’re ready to preview training.',
        action: { kind: 'planner' },
      };
    const followUp = /\b(it|that|this|instead|same session|same workout)\b/.test(q) ? lastWorkout : undefined;
    const request: WorkoutRequest = {
      kind: 'workout',
      minutes: time ? Number(time[1]) : followUp?.minutes,
      home: !singleEquipment && (home || !!followUp?.home),
      only: home ? undefined : (singleEquipment ?? followUp?.only),
      reduced: reduced || !!followUp?.reduced,
      exclude: [...new Set([...(followUp?.exclude ?? []), ...exclude])],
      focus: workoutIntent && explicit && !exclude.length ? explicit.id : followUp?.focus,
      swap: followUp?.swap,
    };
    const preview = previewWorkout(ctx, request);
    if (!('day' in preview)) return { content: preview.error, action: { kind: 'planner' } };
    const { day, changes, planId } = preview;
    const rest = ctx.doneToday
      ? 'Today’s scheduled session is already logged.'
      : ctx.today?.isRestDay
        ? 'Today is a scheduled recovery day.'
        : '';
    const light = request.reduced || ctx.readiness === 'reduced' || ctx.programWeek === 4;
    return {
      content: [
        rest,
        planId ? '**' + day.dayName + ' · ' + day.title + '**' : '**' + day.title + '** · one session only',
        day.exercises.length +
          (day.exercises.length === 1 ? ' exercise · about ' : ' exercises · about ') +
          day.estimatedMinutes +
          ' min including preparation and rest.',
        changes.length
          ? changes.join('\n')
          : exclude.length
            ? 'No substitutions needed for this selection.'
            : '',
        light
          ? 'Reduced targets for this session only. No load increase.'
          : ctx.programWeek
            ? weeks[ctx.programWeek]
            : 'Based on your ' +
              ctx.profile.fitnessGoal.replaceAll('_', ' ') +
              ' goal and available equipment.',
        'Review the targets before starting. Your saved plan is unchanged.',
      ]
        .filter(Boolean)
        .join('\n'),
      action: request,
    };
  }
  return undefined;
}
