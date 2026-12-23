import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { WorkoutSessionPage } from './WorkoutSessionPage';
import { WorkoutRestClock } from '@/components/WorkoutRestClock';
import { useAppStore } from '@/store/useAppStore';
import type { Exercise } from '@/types/fitness';

vi.mock('@/components/simulation/SimulationCanvas', () => ({
  SimulationCanvas: ({ exercise }: { exercise: Exercise }) => <div data-testid="preview">{exercise.id}</div>,
}));
beforeEach(() => {
  vi.useFakeTimers(); localStorage.clear(); useAppStore.setState(useAppStore.getInitialState());
  useAppStore.setState({ isDemoMode: true, isAuthenticated: true });
  const id = useAppStore.getState().startQuickWorkoutSession('UI workout', ['bicep-curl', 'plank']);
  const active = useAppStore.getState().activeWorkout!;
  useAppStore.setState({ activeWorkout: { ...active, exerciseQueue: active.exerciseQueue.map((item) => ({ ...item, targetSets: 1, restSeconds: 2 })) } });
  render(<MemoryRouter initialEntries={[`/workout-session/${id}`]}><WorkoutRestClock /><Routes>
    <Route path="/workout-session/:id" element={<WorkoutSessionPage />} />
    <Route path="/progress" element={<div>Saved workout history</div>} />
  </Routes></MemoryRouter>);
});
afterEach(() => { cleanup(); vi.useRealTimers(); useAppStore.setState(useAppStore.getInitialState()); localStorage.clear(); });

it('updates exercise, simulation, instructions, muscles and inputs, then opens final summary', () => {
  expect(screen.getByLabelText('Auto Advance')).toBeChecked();
  fireEvent.change(screen.getByLabelText('Repetitions'), { target: { value: '7' } });
  fireEvent.change(screen.getByLabelText('External load in kilograms'), { target: { value: '25' } });
  const complete = screen.getByRole('button', { name: 'Complete Set' });
  fireEvent.click(complete); fireEvent.click(complete);
  expect(complete).toBeDisabled(); expect(useAppStore.getState().activeWorkout!.loggedSets).toHaveLength(1);
  expect(screen.getByText(/Next exercise starts in/)).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByTestId('preview')).toHaveTextContent('plank');
  expect(screen.getByLabelText('Hold seconds')).toHaveValue(40);
  expect(screen.getByLabelText('External load in kilograms')).toHaveValue(0);
  expect(screen.getByLabelText('External load in kilograms')).toBeDisabled();
  expect(screen.getByText(/Primary muscles:/)).toBeInTheDocument();
  expect(screen.getByText(/Secondary muscles:/)).toBeInTheDocument();
  expect(screen.getByText('Set 1 of 1')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Hold seconds'), { target: { value: '32' } });
  fireEvent.click(screen.getByRole('button', { name: 'Complete Set' }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip Rest' }));
  expect(screen.getByRole('heading', { name: 'Workout completion summary' })).toBeInTheDocument();
  expect(useAppStore.getState().activeWorkout!.loggedSets[1]).toMatchObject({ reps: 0, durationSeconds: 32, weightKg: 0 });
  fireEvent.click(screen.getByRole('button', { name: 'Complete & Save Workout' }));
  expect(screen.getByText('Saved workout history')).toBeInTheDocument();
  expect(useAppStore.getState().sessions).toHaveLength(1);
});

it('allows manual progression with Auto Advance off and explicit weighted bodyweight holds', () => {
  fireEvent.click(screen.getByLabelText('Auto Advance'));
  fireEvent.click(screen.getByRole('button', { name: 'Complete Set' }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip Rest' }));
  expect(screen.getByTestId('preview')).toHaveTextContent('bicep-curl');
  fireEvent.click(screen.getByRole('button', { name: 'Continue to next exercise' }));
  fireEvent.click(screen.getByLabelText('Weighted variation'));
  fireEvent.change(screen.getByLabelText('External load in kilograms'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Complete Set' }));
  expect(useAppStore.getState().activeWorkout!.loggedSets[1]).toMatchObject({ durationSeconds: 40, weightKg: 5 });
});
