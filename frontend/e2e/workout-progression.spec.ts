import { fillTestCredentials } from './test-account';
import { expect, test } from '@playwright/test';

test('complete workout advances through rest, refresh and offline retries without duplicate sets', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/register');
  await page.getByPlaceholder('Jordan Taylor').fill('Progression Athlete');
  await fillTestCredentials(page, 'progression');
  await page.getByRole('button', { name: /Continue to Onboarding/i }).click();
  await page.getByRole('button', { name: /^Next$/i }).click();
  await page.getByRole('button', { name: /^Next$/i }).click();
  const plan = page.waitForResponse((r) => r.url().endsWith('/workout-plans/generate'));
  await page.getByRole('button', { name: /Generate My Plan & Start/i }).click();
  expect((await plan).status()).toBe(201);
  await page.goto('/exercise/bicep-curl');
  const created = page.waitForResponse((r) => r.url().endsWith('/workout-sessions') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Quick Session', exact: true }).click();
  expect((await created).status()).toBe(201);
  // The session API may finish before the lazy workout route. Don't reload
  // mid-import or let the initial session write overwrite the short fixture.
  await page.waitForURL(/\/workout-session\/[^/]+$/);
  const complete = page.getByRole('button', { name: 'Complete Set', exact: true });
  await expect(complete).toBeEnabled({ timeout: 20000 });
  const sessionId = page.url().split('/').pop();
  // A short two-exercise fixture keeps this a real-browser timer/integration test, not a 5-minute wait.
  const user = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!);
    saved.state.activeWorkout.exerciseQueue = [
      { exerciseId: 'bicep-curl', targetSets: 2, targetReps: 10, restSeconds: 8 },
      { exerciseId: 'plank', targetSets: 1, targetReps: 40, restSeconds: 3 },
    ];
    localStorage.setItem('fitsim-ai-storage-v1', JSON.stringify(saved));
    return saved.state.profile.id;
  });
  await page.route('**/api/v1/**', (route) => route.abort());
  await page.reload();
  await expect(page.getByText('Set 1 of 2', { exact: true })).toBeVisible({ timeout: 20000 });
  await page.getByLabel('Repetitions', { exact: true }).fill('8');
  await page.getByLabel('External load in kilograms').fill('12.5');
  await complete.click();
  await expect(complete).toBeDisabled();
  await expect(page.getByText(/Next set starts in/)).toBeVisible();
  await page.reload();
  await expect(complete).toBeEnabled({ timeout: 20000 });
  await expect(page.getByText('Set 2 of 2', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Repetitions', { exact: true })).toHaveValue('8');
  await complete.click();
  await expect(page.getByText(/Next exercise starts in/)).toBeVisible();
  await page.getByRole('button', { name: 'Skip Rest' }).click();
  await expect(page.getByRole('heading', { name: 'Plank', exact: true })).toBeVisible();
  await expect(page.getByLabel('Hold seconds', { exact: true })).toHaveValue('40');
  await expect(page.getByLabel('External load in kilograms')).toHaveValue('0');
  await page.getByLabel('Hold seconds', { exact: true }).fill('35');
  await complete.click();
  await expect(page.getByRole('heading', { name: 'Workout completion summary' })).toBeVisible({ timeout: 10000 });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Workout completion summary' })).toBeVisible();
  await page.getByRole('button', { name: 'Complete & Save Workout' }).click();
  await expect(page).toHaveURL(/\/progress$/);
  await page.unroute('**/api/v1/**');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(async () => {
    const response = await page.request.get('http://127.0.0.1:8001/api/v1/workout-sessions', { headers: { 'X-Dev-User-Id': user } });
    return (await response.json()).find((s: { id: string }) => s.id === sessionId)?.status;
  }, { timeout: 20000 }).toBe('completed');
  await page.reload();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  const response = await page.request.get('http://127.0.0.1:8001/api/v1/workout-sessions', { headers: { 'X-Dev-User-Id': user } });
  const saved = (await response.json()).find((s: { id: string }) => s.id === sessionId);
  expect(saved.sets).toHaveLength(3);
  expect(new Set(saved.sets.map((s: { id: string }) => s.id)).size).toBe(3);
  expect(saved.total_volume_kg).toBe(200);
  expect(saved.sets.find((s: { duration_seconds?: number }) => s.duration_seconds)).toMatchObject({ duration_seconds: 35, weight_kg: 0, reps: 0 });
  expect(errors).toEqual([]);
});
