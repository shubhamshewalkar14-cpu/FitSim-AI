import { EXERCISE_MAP } from '@/data/exercises';
import type {
  CoachAction,
  EquipmentType,
  PlannedExercise,
  UserProfile,
  WorkoutDay,
  WorkoutPlan,
} from '@/types/fitness';
import { adjustDay, swapOptions } from './program';
import {
  estimateWorkoutMinutes,
  generateDeterministicWorkoutPlan,
  isExerciseEquipmentAvailable,
  isExerciseSafeForLimitations,
} from './workoutRecommendation';
import type { CoachContext } from './coachContext';

export type WorkoutRequest = Extract<CoachAction, { kind: 'workout' }>;

export function eligibleForProfile(id: string, profile: UserProfile) {
  const ex = EXERCISE_MAP[id];
  return (
    !!ex &&
    isExerciseEquipmentAvailable(
      ex,
      profile.availableEquipment.length ? profile.availableEquipment : ['bodyweight'],
    ) &&
    isExerciseSafeForLimitations(ex, profile.physicalLimitations) &&
    !(profile.experienceLevel === 'beginner' && ex.difficulty === 'advanced')
  );
}

export function targetLabel(item: PlannedExercise) {
  return (
    item.sets +
    ' × ' +
    item.targetReps +
    (EXERCISE_MAP[item.exerciseId]?.movementPattern === 'core_stability' ? 's' : ' reps')
  );
}

export interface Preview {
  planId?: string;
  original: WorkoutDay;
  baseline: WorkoutDay;
  day: WorkoutDay;
  changes: string[];
  options: { index: number; choices: PlannedExercise[] }[];
  error?: string;
}

// Rebuild from the current catalog, not a model-provided list. Keep swaps separate
// from temporary readiness adjustments so recovery targets never compound on save.
export function previewWorkout(
  ctx: CoachContext,
  request: WorkoutRequest,
  selections: Record<number, string> = {},
): Preview | { error: string } {
  if (ctx.readiness === 'rest')
    return { error: 'Recovery selected. Change your check-in when you want to train.' };
  if (
    request.minutes !== undefined &&
    (!Number.isInteger(request.minutes) || request.minutes < 10 || request.minutes > 180)
  )
    return { error: 'Choose a workout between 10 and 180 minutes.' };
  if (
    request.only &&
    (!ctx.profile.availableEquipment.includes(request.only) || request.exclude?.includes(request.only))
  )
    return {
      error:
        'That equipment is unavailable in your profile or excluded from this request. Review your equipment first.',
    };
  const equipment: EquipmentType[] = request.only
    ? [request.only]
    : request.home
      ? ['bodyweight']
      : (ctx.profile.availableEquipment.length
          ? ctx.profile.availableEquipment
          : ['bodyweight' as const]
        ).filter((item) => !request.exclude?.includes(item));
  const profile = {
    ...ctx.profile,
    availableEquipment: equipment.length ? equipment : ['bodyweight' as const],
  };
  const matching = ctx.upcoming.find(({ day }) =>
    day.exercises.some((item) => {
      const ex = EXERCISE_MAP[item.exerciseId];
      return request.swap
        ? request.swap === item.exerciseId
        : ex?.equipment.some((eq) => request.exclude?.includes(eq));
    }),
  );
  if (request.swap && !matching)
    return {
      error: 'That exercise is not on your current schedule. Choose a movement from your plan to replace.',
    };
  const focus = request.focus ? EXERCISE_MAP[request.focus] : undefined;
  if (request.focus && (!focus || !eligibleForProfile(request.focus, profile)))
    return {
      error:
        'That movement does not match your equipment or profile filters. Ask for an alternative instead.',
    };
  const standalone = !!(
    focus ||
    request.only ||
    request.home ||
    request.minutes ||
    !ctx.plan ||
    !ctx.upcoming.length
  );
  if (standalone && request.swap)
    return { error: 'Review the scheduled substitution separately from a one-time workout.' };
  let plan: WorkoutPlan;
  let original: WorkoutDay;
  if (standalone) {
    // A single piece of kit may have no matches in the full-body day A blueprint.
    // Choose distinct eligible patterns before asking the planner to assign targets.
    const byPattern = new Map<string, string>();
    if (request.only && !focus) {
      for (const ex of Object.values(EXERCISE_MAP)) {
        if (!eligibleForProfile(ex.id, profile)) continue;
        if (!byPattern.has(ex.movementPattern) || profile.exercisePreferences.includes(ex.name))
          byPattern.set(ex.movementPattern, ex.id);
      }
    }
    const customExerciseIds = focus ? [focus.id] : request.only ? [...byPattern.values()] : undefined;
    plan = generateDeterministicWorkoutPlan({
      profile: {
        ...profile,
        preferredDays: [ctx.weekday],
        sessionDurationMinutes: request.minutes ?? profile.sessionDurationMinutes,
      },
      splitType: customExerciseIds ? 'custom' : request.home ? 'bodyweight' : 'full_body',
      customExerciseIds,
    });
    original = {
      ...plan.days.find((d) => d.dayName === ctx.weekday)!,
      title: focus
        ? focus.name + ' session'
        : request.only
          ? request.only[0].toUpperCase() + request.only.slice(1) + ' session'
          : request.home
            ? 'Bodyweight session'
            : 'Personal workout',
    };
  } else {
    plan = ctx.plan!;
    original = (matching ?? ctx.upcoming[0]).day;
  }
  const changes: string[] = [];
  const options: Preview['options'] = [];
  const exercises = original.exercises.slice();
  for (const [index, item] of original.exercises.entries()) {
    const ex = EXERCISE_MAP[item.exerciseId];
    if (!ex) return { error: 'An exercise is missing from the catalog. Review your plan first.' };
    const current = { ...original, exercises };
    const allowed =
      eligibleForProfile(item.exerciseId, profile) && (plan.splitType !== 'bodyweight' || ex.isBodyweight);
    const choices: PlannedExercise[] = swapOptions(item, current, profile, plan)
      .filter((option) => eligibleForProfile(option.exerciseId, profile))
      .sort(
        (a, b) =>
          Number(EXERCISE_MAP[b.exerciseId].movementPattern === ex.movementPattern) -
          Number(EXERCISE_MAP[a.exerciseId].movementPattern === ex.movementPattern),
      );
    if (allowed) choices.unshift(item);
    const replacing = request.swap === item.exerciseId;
    const replacement = replacing ? request.replacement : undefined;
    const preferred =
      selections[index] ??
      replacement ??
      (!allowed || replacing
        ? choices.find((c) => c.exerciseId !== item.exerciseId)?.exerciseId
        : item.exerciseId);
    const chosen = choices.find((c) => c.exerciseId === preferred);
    if (!chosen) {
      return {
        error:
          'No compatible replacement for ' +
          ex.name +
          ' in this session without duplicating another movement. Try a separate bodyweight workout or review your plan.',
      };
    }
    exercises[index] = chosen;
    if (chosen.exerciseId !== item.exerciseId)
      changes.push(ex.name + ' → ' + EXERCISE_MAP[chosen.exerciseId].name);
    options.push({ index, choices });
  }
  if (!exercises.length)
    return {
      error: 'No matching exercises for your equipment and profile. Review your preferences in the planner.',
    };
  const baseline = { ...original, exercises, estimatedMinutes: estimateWorkoutMinutes(exercises) };
  const readiness = request.reduced ? 'reduced' : ctx.readiness;
  const adjusted = adjustDay(
    baseline,
    ctx.history,
    standalone ? (ctx.programWeek === 4 ? 4 : 1) : ctx.programWeek,
    readiness,
  );
  const work = adjusted.exercises.slice();
  if (request.minutes) {
    while (work.length && estimateWorkoutMinutes(work) > request.minutes) work.pop();
    if (!work.length)
      return {
        error: 'There is not enough time for these targets with preparation and rest. Try a longer session.',
      };
  }
  const day = { ...adjusted, exercises: work, estimatedMinutes: estimateWorkoutMinutes(work) };
  return {
    planId: standalone ? undefined : plan.id,
    original,
    baseline,
    day,
    changes,
    options: options.slice(0, work.length),
  };
}
