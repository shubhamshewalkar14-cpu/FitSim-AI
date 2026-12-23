import catalog from '../public/models/manifest.json' with { type: 'json' };
import { expect, test, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, actionTimeout: 15000 });
test.setTimeout(420_000);

const motions = [
  ['barbell-squat', 'Barbell back squat'],
  ['push-up', 'Push-ups'],
  ['bicep-curl', 'Dumbbell curls'],
  ['plank', 'Plank'],
  ['bench-press', 'BenchPress_Cycle'],
] as const;

async function enterDemo(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('region', { name: "This week's training statistics" })).toBeVisible();
}

test('all skinned demonstrations, cameras, playback and written fallback', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setViewportSize({ width: 1450, height: 955 });
  await enterDemo(page);
  await page.goto('/simulation/barbell-squat');
  const player = page.locator('[data-clip]');
  const canvas = player.locator('canvas');
  const timeline = page.getByLabel('Animation timeline scrubber');
  const button = (name: string) => player.getByRole('button', { name, exact: true });
  const select = page.getByLabel('Select exercise for 3D simulation');
  for (const [id, entry] of Object.entries(catalog.exercises)) {
    const clip = entry.animationNames[0];
    await select.selectOption(id);
    await expect(player).toHaveAttribute('data-clip', clip, { timeout: 20000 });
    await expect(canvas).toHaveCount(1);
    await button('Pause simulation').click();
    await timeline.fill('500');
    await expect(timeline).toHaveValue('500');
    await expect(button('Muscles')).toHaveCount(0);
    const renders = new Set<string>();
    for (const view of ['front', 'side', 'rear']) {
      await button(view).click();
      await expect(player).toHaveAttribute('data-camera', view.toLowerCase());
      await button('Angles').click();
      await expect(player.getByText(/Measured on the rig/)).toBeVisible({ timeout: 10000 });
      await button('Angles').click();
      await canvas.evaluate((element) => element.scrollIntoView({ block: 'center' }));
      const pixels = await canvas.screenshot({ path: info.outputPath(id + '-' + view + '.png') });
      expect(pixels.length).toBeGreaterThan(5000);
      renders.add(pixels.toString('base64'));
    }
    expect(renders.size).toBe(3);
    if (id === 'plank') {
      await expect(player.getByText('15s remaining')).toBeVisible();
      await button('Play simulation').click();
      await expect(player.getByText(/1[0-4]s remaining/)).toBeVisible();
      await button('Restart simulation').click();
      await expect(player.getByText(/^(30|29)s remaining$/)).toBeVisible();
      await expect(player.getByText(/^(28|27)s remaining$/)).toBeVisible();
      continue;
    }
    await button('Next frame').click();
    expect(Number(await timeline.inputValue())).toBeGreaterThan(500);
    await button('Previous frame').click();
    await expect(timeline).toHaveValue('500');
  }

  await button('Skeleton').click();
  await expect(button('Skeleton')).toHaveAttribute('aria-pressed', 'true');
  await button('Skeleton').click();
  const original = await canvas.screenshot();
  await button('Zoom in').click();
  expect((await canvas.screenshot()).equals(original)).toBe(false);
  await button('Zoom out').click();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 210, box.y + 100, { steps: 5 });
  await page.mouse.up();
  expect((await canvas.screenshot()).equals(original)).toBe(false);
  for (const label of ['0.25x', '0.5x', '2x', '1x']) {
    await button(label).click();
    await expect(button(label)).toHaveAttribute('aria-pressed', 'true');
  }
  await button('Fullscreen').click();
  await button('Exit fullscreen').click();
  await button('Restart simulation').click();
  await expect.poll(async () => Number(await timeline.inputValue())).toBeLessThan(500);
  await expect.poll(async () => Number(await timeline.inputValue())).toBeGreaterThan(25);
  await button('female').click();
  await expect(player).toHaveAttribute('data-athlete', 'female', { timeout: 15000 });
  await expect(canvas).toHaveCount(1);
  await page.route('**/models/manifest.json', (route) => {
    const missing = structuredClone(catalog);
    Reflect.deleteProperty(missing.exercises, 'dumbbell-fly');
    return route.fulfill({ json: missing });
  });
  await page.goto('/simulation/dumbbell-fly');
  await expect(page.getByText('Animation unavailable', { exact: true })).toBeVisible();
  await expect(page.getByText('Step-by-Step Execution')).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await select.selectOption('push-up');
  await expect(player).toHaveAttribute('data-athlete', 'female', { timeout: 15000 });
  await expect(player).toHaveAttribute('data-clip', 'Push-ups');
  await page.locator('details > summary').click();
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'invalid.glb',
      mimeType: 'model/gltf-binary',
      buffer: Buffer.from('invalid'),
    });
  await expect(page.getByText('Animation unavailable', { exact: true })).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear Local GLBs' }).click();
  await expect(player).toHaveAttribute('data-clip', 'Push-ups', { timeout: 15000 });
  expect(errors).toEqual([]);
});

test('active workout reuses the studio through rest, holds, refresh and completion', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await enterDemo(page);
  await page.goto('/exercise/barbell-squat');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Quick Session').click();
  await expect(page).toHaveURL(/workout-session/);
  // Only the isolated demo browser is seeded. All transitions use real UI actions.
  await page.evaluate(
    (ids) => {
      const storage = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!);
      storage.state.activeWorkout.exerciseQueue = ids.map((exerciseId) => ({
        exerciseId,
        targetSets: exerciseId === 'plank' ? 2 : 1,
        targetReps: exerciseId === 'plank' ? 4 : 8,
        restSeconds: 3,
      }));
      localStorage.setItem('fitsim-ai-storage-v1', JSON.stringify(storage));
    },
    motions.map(([id]) => id),
  );
  await page.reload();
  const player = page.locator('[data-clip]');
  let requests = 0;
  page.on('request', (req) => {
    if (req.url().endsWith('male_athlete.glb')) requests++;
  });
  for (const [id, clip] of motions) {
    await expect(player).toHaveAttribute('data-clip', clip, { timeout: 20000 });
    await expect(player).toHaveAttribute(
      'data-camera',
      {
        'barbell-squat': 'perspective',
        'push-up': 'side',
        'bicep-curl': 'front',
        plank: 'side',
        'bench-press': 'perspective',
      }[id],
    );
    await expect(page.locator('canvas')).toHaveCount(1);
    if (id === 'barbell-squat' || id === 'bicep-curl')
      await page.locator('canvas').evaluate((el) => el.setAttribute('data-workout', 'current'));
    else await expect(page.locator('canvas')).toHaveAttribute('data-workout', 'current');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      1,
    );
    if (id === 'barbell-squat') {
      await button('Expand studio').click();
      await expect(page.getByLabel('Animation timeline scrubber')).toBeVisible();
      await expect(page.locator('canvas')).toHaveCount(1);
      await button('Exit fullscreen').click();
      await page.getByLabel('External load in kilograms').fill('25');
    } else {
      await expect(page.getByLabel('External load in kilograms')).toHaveValue('0');
    }
    if (id === 'plank') {
      await expect(player.getByText('4s remaining')).toBeVisible();
      await page.getByLabel('Hold seconds').fill('8');
      await expect(player.getByText('8s remaining')).toBeVisible();
      await button('Play simulation').click();
      await expect(player.getByText(/^[3-7]s remaining/)).toBeVisible();
      await button('Pause').click();
      const held = await player.locator('output').textContent();
      await page.waitForTimeout(1100);
      expect(await player.locator('output').textContent()).toBe(held);
      await button('Resume').click();
      await expect(player.getByText('0s remaining')).toBeVisible({ timeout: 11000 });
      await button('Complete Set').click();
      await expect(button('Complete Set')).toBeDisabled();
      await button('Skip Rest').click();
      await expect(page.getByText('Set 2 of 2', { exact: true })).toBeVisible();
      await expect(button('Pause simulation')).toBeVisible();
      await expect(player.getByText(/^[3-7]s remaining/)).toBeVisible();
    }
    await button('Complete Set').click();
    await expect(button('Complete Set')).toBeDisabled();
    await expect(player.getByText(/Preview paused/)).toBeVisible();
    if (id === 'push-up') await page.reload();
    if (id === 'bicep-curl') await button('Skip Rest').click();
  }
  await expect(page.getByRole('heading', { name: 'Workout completion summary' })).toBeVisible({
    timeout: 10000,
  });
  await expect(page.getByText(/6 sets completed/)).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(requests).toBeLessThanOrEqual(2);
  await button('Complete & Save Workout').click();
  await expect(page).toHaveURL(/progress$/);
  expect(errors).toEqual([]);
});
