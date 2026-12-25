import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { EXERCISES } from '@/data/exercises';
import { useAppStore } from '@/store/useAppStore';
import { App } from '@/App';

describe('FitSim AI Core User Flows', () => {
  beforeEach(() => {
    // Component/store tests must never write to a running developer API.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline unit test')));
    useAppStore.getState().wipeAllUserData();
    window.history.pushState({}, '', '/');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('seeds at least 19 complete exercises with required fields', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(19);
    for (const ex of EXERCISES) {
      expect(ex.id).toBeTruthy();
      expect(ex.instructions.length).toBeGreaterThanOrEqual(3);
      expect(ex.primaryMuscles.length).toBeGreaterThanOrEqual(1);
      if (ex.id === 'plank') {
        expect(ex.animationAsset.phases).toEqual([expect.objectContaining({ id:'hold', startNorm:0, endNorm:1 })]);
      } else {
        expect(ex.animationAsset.phases.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('allows entering Demo Mode from Landing Page and navigating to Dashboard', async () => {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Launch Interactive Demo/i });
    fireEvent.click(demoBtn);

    const welcomeHeading = await screen.findByText(/Welcome, Alex/i, {}, { timeout: 6000 });
    expect(welcomeHeading).toBeInTheDocument();
  }, 15000);

  it('supports registration, onboarding completion, workout session logging, and progress update in store', () => {
    const store = useAppStore.getState();
    store.registerAccount('qa@fitsim.ai', 'QA Tester');
    expect(useAppStore.getState().isAuthenticated).toBe(true);

    const plan = useAppStore.getState().completeOnboarding({
      age: 30,
      heightCm: 180,
      weightKg: 78,
      fitnessGoal: 'muscle_gain',
      experienceLevel: 'intermediate',
      availableEquipment: ['barbell', 'dumbbell', 'bodyweight'],
      preferredDays: ['Mon', 'Wed', 'Fri'],
      sessionDurationMinutes: 45,
    });

    expect(plan.days.filter((d) => !d.isRestDay).length).toBe(3);
    const firstTrainingDay = plan.days.find((d) => !d.isRestDay)!;
    const sessionId = useAppStore.getState().startWorkoutSession(firstTrainingDay, plan.id);
    expect(useAppStore.getState().activeWorkout?.sessionId).toBe(sessionId);

    useAppStore.getState().logWorkoutSet({
      exerciseId: firstTrainingDay.exercises[0].exerciseId,
      setNumber: 1,
      reps: 10,
      weightKg: 50,
      trackingSource: 'manual',
    });

    const completed = useAppStore.getState().completeActiveWorkout('moderate', 'Felt strong');
    expect(completed?.totalVolumeKg).toBe(500);
    expect(useAppStore.getState().sessions).toHaveLength(1);
    expect(useAppStore.getState().activeWorkout).toBeNull();
  });

  it('persists live pose summaries, body measurements, and supports JSON export + wipe', () => {
    const store = useAppStore.getState();
    store.registerAccount('export@fitsim.ai', 'Export User');
    store.addPoseSummary({
      exerciseId: 'barbell-squat',
      totalReps: 12,
      validReps: 12,
      averageConfidence: 0.94,
      formFeedbackItems: ['Solid squat depth.'],
      durationSeconds: 90,
    });
    store.addBodyMeasurement(75.5, 'Morning weigh-in');

    const json = JSON.parse(useAppStore.getState().exportAllDataJson());
    expect(json.poseSummaries).toHaveLength(1);
    expect(json.bodyMeasurements).toHaveLength(1);
    expect(json.profile.weightKg).toBe(75.5);

    useAppStore.getState().wipeAllUserData();
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(useAppStore.getState().profile).toBeNull();
  });
});
