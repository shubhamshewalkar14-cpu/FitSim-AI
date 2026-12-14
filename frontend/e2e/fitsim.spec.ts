import { expect, test } from '@playwright/test';

test.describe('FitSim AI End-to-End Flows', () => {
  test('register, complete onboarding, generate plan, browse exercises, simulate, live trainer, session, progress, muscle explorer, and AI coach', async ({
    page,
  }) => {
    await page.goto('/register');
    await page.getByPlaceholder('Jordan Taylor').fill('E2E Athlete');
    await page.getByPlaceholder('you@example.com').fill('e2e@fitsim.ai');
    await page.getByPlaceholder('Minimum 6 characters').fill('password123');
    await page.getByRole('button', { name: /Continue to Onboarding/i }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByRole('button', { name: /^Next$/i }).click();
    await page.getByRole('button', { name: /^Next$/i }).click();
    await page.getByRole('button', { name: /Generate My Plan & Start/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/Welcome, E2E/i)).toBeVisible();

    // Browse Exercise Library
    await page.getByRole('link', { name: /Exercises/i }).click();
    await expect(page).toHaveURL(/\/exercise-library/);
    await expect(page.getByText('Barbell Squat')).toBeVisible();

    // Muscle Explorer
    await page.getByRole('link', { name: /Muscles/i }).click();
    await expect(page).toHaveURL(/\/muscle-explorer/);
    await page.getByRole('button', { name: /^quadriceps$/i }).click();
    await expect(page.getByText(/Barbell Squat/i).first()).toBeVisible();

    // Open 3D Simulation and test playback controls & camera presets
    await page.goto('/simulation/barbell-squat');
    await expect(page.getByText(/3D Workout Simulation Studio/i)).toBeVisible();
    await page.getByRole('button', { name: /Pause simulation/i }).click();
    await page.getByRole('button', { name: /Play simulation/i }).click();
    await page.getByRole('button', { name: /2x/i }).click();
    await page.getByRole('button', { name: /^side$/i }).click();

    // Live AI Trainer (Synthetic Pose Test Mode)
    await page.goto('/live-trainer?exercise=barbell-squat');
    await expect(page.getByText(/AI Live Trainer/i)).toBeVisible();
    await page.getByRole('button', { name: /Test With Synthetic Pose/i }).click();
    await expect(page.getByText(/Synthetic Pose Test Feed/i)).toBeVisible();

    // Start and complete a workout session
    await page.goto('/workout-planner');
    await page.getByRole('button', { name: /^Start$/i }).first().click();
    await expect(page).toHaveURL(/\/workout-session\//);
    await page.getByRole('button', { name: /Complete Set/i }).click();
    await page.getByRole('button', { name: /Complete & Save Workout/i }).click();

    await expect(page).toHaveURL(/\/progress/);
    await expect(page.getByText(/Workouts Completed/i)).toBeVisible();
    await expect(page.getByText(/Weight Progression/i)).toBeVisible();

    // AI Coach (Fallback works without Gemini API key)
    await page.goto('/ai-coach');
    await page.getByPlaceholder('Ask your AI trainer...').fill('Explain Barbell Squat form');
    await page.getByRole('button', { name: /Send/i }).click();
    await expect(page.getByText(/Barbell Squat/i).first()).toBeVisible();
  });
});
