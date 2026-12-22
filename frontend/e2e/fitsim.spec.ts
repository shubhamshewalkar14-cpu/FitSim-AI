import { expect, test } from '@playwright/test';

test.describe('FitSim AI End-to-End Flows', () => {
  test('offline timed workout survives reload and syncs once after reconnect', async ({ page }) => {
    await page.goto('/register');
    await page.getByPlaceholder('Jordan Taylor').fill('Offline Athlete');
    await page.getByPlaceholder('you@example.com').fill('offline@fitsim.ai');
    await page.getByPlaceholder('Minimum 6 characters').fill('password123');
    await page.getByRole('button', { name: /Continue to Onboarding/i }).click();
    await page.getByRole('button', { name: /^Next$/i }).click();
    await page.getByRole('button', { name: /^Next$/i }).click();
    const plan = page.waitForResponse((r) => r.url().endsWith('/workout-plans/generate'));
    await page.getByRole('button', { name: /Generate My Plan & Start/i }).click();
    expect((await plan).status()).toBe(201);
    await page.route('**/api/v1/**', (route) => route.abort());
    await page.goto('/exercise/plank');
    await page.getByRole('button', { name: 'Quick Session', exact: true }).click();
    const sessionId = page.url().split('/').pop();
    await page.getByLabel('Hold seconds', { exact: true }).fill('40');
    await page.getByLabel(/Set effort/).selectOption('7');
    await page.getByRole('button', { name: 'Complete Set', exact: true }).click();
    await page.getByRole('button', { name: /Complete & Save Workout/i }).click();
    await page.reload();
    const user = await page.evaluate(() => JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state.profile.id);
    await page.unroute('**/api/v1/**');
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(async () => {
      const response = await page.request.get('http://127.0.0.1:8001/api/v1/workout-sessions', { headers: { 'X-Dev-User-Id': user } });
      return (await response.json()).find((s: { id: string }) => s.id === sessionId)?.status;
    }).toBe('completed');
    await page.reload();
    const history = await page.request.get('http://127.0.0.1:8001/api/v1/workout-sessions', { headers: { 'X-Dev-User-Id': user } });
    const saved = (await history.json()).find((s: { id: string }) => s.id === sessionId);
    expect(saved.sets).toHaveLength(1);
    expect(saved.sets[0].duration_seconds).toBe(40);
    expect(saved.sets[0].reps).toBe(0);
    expect(saved.sets[0].rpe).toBe(7);
    expect(saved.total_volume_kg).toBe(0);
  });
  test('register, complete onboarding, generate plan, browse exercises, simulate, live trainer, session, progress, muscle explorer, and AI coach', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', (response) => {
      if (response.url().includes('/api/v1/')) console.log(response.request().method(), new URL(response.url()).pathname, response.status());
    });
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
    await page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: 'Exercises', exact: true }).click();
    await expect(page).toHaveURL(/\/exercise-library/);
    await expect(page.getByText('Barbell Squat')).toBeVisible();

    // Muscle Explorer
    await page.getByRole('link', { name: 'Muscle Explorer', exact: true }).click();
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
    await expect(page.getByRole('heading', { name: 'AI Live Trainer', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Test With Synthetic Pose/i }).click();
    await expect(page.getByText(/Synthetic Pose Test Feed/i)).toBeVisible();

    // Start and complete a workout session
    await page.goto('/workout-planner');
    await page.getByRole('group', { name: 'Choose a training day' }).getByRole('button', { name: /^Mon / }).click();
    const sessionCreated = page.waitForResponse((r) => r.url().endsWith('/workout-sessions') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /^Start$/i }).first().click();
    const created = await sessionCreated;
    expect(created.status()).toBe(201);
    const sessionId = (await created.json()).id;
    await expect(page).toHaveURL(/\/workout-session\//);
    const setSaved = page.waitForResponse((r) => r.url().endsWith('/sets') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Complete Set/i }).click();
    const setResponse = await setSaved;
    expect(setResponse.url()).toContain(`/workout-sessions/${sessionId}/sets`);
    expect(setResponse.status()).toBe(201);
    const completed = page.waitForResponse((r) => r.url().endsWith(`/workout-sessions/${sessionId}/complete`));
    await page.getByRole('button', { name: /Complete & Save Workout/i }).click();
    expect((await completed).status()).toBe(200);

    await expect(page).toHaveURL(/\/progress/);
    await expect(page.getByText(/Workouts Completed/i)).toBeVisible();
    await expect(page.getByText(/Weight Progression/i)).toBeVisible();

    // AI Coach (Fallback works without Gemini API key)
    await page.goto('/ai-coach');
    await page.getByPlaceholder('Ask your AI trainer...').fill('Explain Barbell Squat form');
    await page.getByRole('button', { name: /Send/i }).click();
    await expect(page.getByText(/Barbell Squat/i).first()).toBeVisible();
    const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state.profile.id);
    const history = await page.request.get('http://127.0.0.1:8001/api/v1/workout-sessions', { headers: { 'X-Dev-User-Id': userId } });
    expect(history.ok()).toBe(true);
    const saved = (await history.json()).find((s: { id: string }) => s.id === sessionId);
    expect(saved.status).toBe('completed');
    expect(saved.sets).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('remaining routes and mobile navigation render without uncaught errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
    await expect(page.getByRole('heading', { name: 'Welcome, Alex' })).toBeVisible();
    for (const [path, heading] of [
      ['/exercise/barbell-squat', 'Barbell Squat'],
      ['/exercise/missing', 'Exercise not found'],
      ['/workout-session/missing', 'No Active Workout Session'],
      ['/profile', 'Athlete Profile'],
      ['/settings', 'Settings & Privacy'],
      ['/programs', 'Workout Planner'],
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    }
    await expect(page).toHaveURL(/\/workout-planner/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Drawer navigation' })).toBeVisible();
    await page.getByRole('button', { name: 'Close navigation menu' }).last().click();
    await expect(page.getByRole('navigation', { name: 'Drawer navigation' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
