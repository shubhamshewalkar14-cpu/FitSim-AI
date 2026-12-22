import { expect, test } from '@playwright/test';

test('planner readiness, favorites and real API journal replay across reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/register');
  await page.getByPlaceholder('Jordan Taylor').fill('Journal Athlete');
  await page.getByPlaceholder('you@example.com').fill('journal@fitsim.test');
  await page.getByPlaceholder('Minimum 6 characters').fill('password123');
  await page.getByRole('button', { name: /Continue to Onboarding/ }).click();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'No equipment', exact: true }).click();
  const created = page.waitForResponse((r) => r.url().endsWith('/workout-plans/generate'));
  await page.getByRole('button', { name: /Generate My Plan/ }).click();
  expect((await created).status()).toBe(201);
  await page.goto('/workout-planner');
  await page
    .getByRole('group', { name: 'Choose a training day' })
    .getByRole('button')
    .filter({ hasText: 'exercises' })
    .first()
    .click();
  await page.getByLabel('Program week').selectOption('4');
  await expect(page.getByText(/Reduced target/).first()).toBeVisible();
  await page.getByLabel('Readiness', { exact: false }).selectOption('rest');
  await expect(page.getByText('Recovery day', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Program week')).toHaveValue('4');
  await page.goto('/exercise-library');
  await page.getByRole('button', { name: 'Favorite Plank' }).click();
  await page.reload();
  await page.getByLabel('Favorites only').check();
  await expect(page.getByRole('button', { name: /^Favorite / })).toHaveCount(1);
  await page.goto('/nutrition');
  await page.route('**/api/v1/journal*', (route) => route.abort());
  await page.getByRole('button', { name: 'Add water' }).click();
  await page.getByLabel('Serving (g)').fill('50');
  await page.getByRole('button', { name: 'Add food' }).click();
  await page.reload();
  await expect(page.getByText('171.5 kcal', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Water' })).toBeVisible();
  await page.unroute('**/api/v1/journal*');
  const user = await page.evaluate(
    () => JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state.profile.id,
  );
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  const getEntries = async () =>
    (
      await page.request.get('http://127.0.0.1:8001/api/v1/journal', { headers: { 'X-Dev-User-Id': user } })
    ).json();
  await expect.poll(async () => (await getEntries()).length).toBe(2);
  await page.getByRole('button', { name: 'Remove Water' }).click();
  await expect
    .poll(async () => (await getEntries()).filter((e: { deleted: boolean }) => e.deleted).length)
    .toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Save reminder' }).click();
  await expect(page.getByText('Reminder saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('On at 18:00')).toBeVisible();
  await page.getByRole('button', { name: 'Turn off' }).click();
  await page.goto('/progress');
  await page.getByLabel('Previous month').click();
  await page.getByLabel('Next month').click();
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
  await page
    .getByLabel('Add progress photo')
    .setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByAltText(/Progress on /)).toBeVisible();
  await page.reload();
  await expect(page.getByAltText(/Progress on /)).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete photo' }).click();
  await expect(page.getByAltText(/Progress on /)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('jumping jack test feed counts a cycle without saving exercise data', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/live-trainer?exercise=jumping-jack');
  await expect(page.getByLabel('Choose live trainer exercise')).toHaveValue('jumping-jack');
  await page.getByRole('button', { name: 'Test With Synthetic Pose', exact: true }).click();
  await expect(page.getByText('Counted Reps').locator('..')).toContainText(/[1-9]/, { timeout: 12000 });
  await expect(page.getByRole('button', { name: /Save.*Summary/ })).toBeDisabled();
});
