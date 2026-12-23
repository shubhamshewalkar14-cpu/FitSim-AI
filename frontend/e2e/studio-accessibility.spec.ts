import { expect, test, type Page } from '@playwright/test';

async function enterStudio(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('region', { name: "This week's training statistics" })).toBeVisible();
  await page.goto('/simulation/push-up');
  await expect(page.getByText('Step-by-Step Execution')).toBeVisible();
}

test('no WebGL API: keep guidance and do not download an unusable athlete', async ({ page }) => {
  const assets: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.glb')) assets.push(request.url());
  });
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  );
  await enterStudio(page);
  await expect(page.getByText(/3D rendering unavailable/)).toBeVisible();
  await page.getByLabel('Select exercise for 3D simulation').selectOption('bench-press');
  await expect(page).toHaveURL(/bench-press$/);
  await expect(page.getByText('Step-by-Step Execution')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry renderer' })).toHaveCount(0);
  expect(assets).toEqual([]);
});

test('reduced motion pauses each new clip until keyboard playback is requested', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await enterStudio(page);
  const player = page.locator('[data-clip]');
  const timeline = page.getByLabel('Animation timeline scrubber');
  const play = player.getByRole('button', { name: 'Play simulation' });
  await expect(play).toBeVisible({ timeout: 20000 });
  await expect(timeline).toHaveValue('0');
  await play.focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => Number(await timeline.inputValue()), { timeout: 12000 }).toBeGreaterThan(0);
  await page.getByLabel('Select exercise for 3D simulation').selectOption('bench-press');
  await expect(player).toHaveAttribute('data-clip', 'BenchPress_Cycle');
  await expect(play).toBeVisible();
  await expect(timeline).toHaveValue('0');
  await player.getByRole('button', { name: 'rear', exact: true }).press('Space');
  await expect(player).toHaveAttribute('data-camera', 'rear');
  await expect(play).toBeVisible();
  await player.getByRole('button', { name: 'Angles', exact: true }).press('Enter');
  await expect(player.getByText(/Measured on the rig/)).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});
