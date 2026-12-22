import { expect, it } from 'vitest';
import cases from '@/test/fixtures/recommendation_cases.json';
import { createDemoProfile } from '@/data/demoData';
import { generateDeterministicWorkoutPlan } from '../workoutRecommendation';
import type { EquipmentType } from '@/types/fitness';

for (const fixture of cases) it(fixture.name, () => {
  const plan = generateDeterministicWorkoutPlan({
    profile: { ...createDemoProfile(), fitnessGoal:fixture.goal==='recomposition'?'recomposition':'general_fitness', experienceLevel: 'beginner', availableEquipment: fixture.equipment as EquipmentType[],
      physicalLimitations: fixture.limitations, preferredDays: ['Mon'], sessionDurationMinutes: 45 },
    splitType: 'custom', customExerciseIds: fixture.custom,
  });
  if(fixture.targets)expect(plan.days[0].exercises.map(e=>e.targetReps)).toEqual(fixture.targets);
  expect(plan.days[0].exercises.map((e) => e.exerciseId)).toEqual(fixture.expected);
});
