import { expect, test } from '@playwright/test';
import catalog from '../public/models/manifest.json' with { type: 'json' };

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });

test('second athlete: all viewpoints, repeated switches and renderer recovery', async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1024, height: 850 });
  await page.addInitScript(() => {
    sessionStorage.setItem('fitsim-studio-athlete', 'female');
    // Count native allocations, not Three.js objects or estimates of GPU bytes.
    const counts = { Buffer: 0, Texture: 0, Program: 0 };
    Object.assign(window, { studioAllocations: counts });
    const gl = WebGL2RenderingContext.prototype;
    for (const key of ['Buffer', 'Texture', 'Program'] as const) {
      const seen = new WeakSet<object>();
      for (const method of ['create', 'delete'] as const) {
        const name = (method + key) as keyof WebGL2RenderingContext;
        const original = gl[name] as Function;
        Object.defineProperty(gl, name, {
          configurable: true,
          writable: true,
          value: function (...args: unknown[]) {
            const result = original.apply(this, args);
            if (method === 'create' && result) {
              seen.add(result);
              counts[key]++;
            } else if (method === 'delete' && seen.delete(args[0] as object)) counts[key]--;
            return result;
          },
        });
      }
    }
  });
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('region', { name: "This week's training statistics" })).toBeVisible();
  await page.goto('/simulation/barbell-squat');
  const select = page.getByLabel('Select exercise for 3D simulation');
  const player = page.locator('[data-clip]');
  const canvas = player.locator('canvas');
  await expect(player).toHaveAttribute('data-athlete', 'female', { timeout: 20000 });
  await canvas.evaluate((el) => el.setAttribute('data-original', 'yes'));
  const snapshots = [];
  for (let pass = 0; pass < 3; pass++) {
    for (const [id, entry] of Object.entries(catalog.exercises)) {
      await select.selectOption(id);
      await expect(player).toHaveAttribute('data-clip', entry.animationNames[0]);
      await expect(canvas).toHaveAttribute('data-original', 'yes');
      await player.getByRole('button', { name: 'Pause simulation' }).click();
      await page.getByLabel('Animation timeline scrubber').fill('500');
      if (pass === 0) {
        const views = new Set<string>();
        for (const view of ['front', 'side', 'rear']) {
          await player.getByRole('button', { name: view, exact: true }).click();
          await expect(player).toHaveAttribute('data-camera', view);
          await canvas.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          const png = await canvas.screenshot({
            path: info.outputPath('female-' + id + '-' + view + '.png'),
          });
          expect(png.length).toBeGreaterThan(5000);
          views.add(png.toString('base64'));
        }
        expect(views.size).toBe(3);
      }
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
    }
    await page.waitForTimeout(500); // Allow R3F idle disposal after the last prop change.
    snapshots.push(
      await page.evaluate(
        () => (window as unknown as { studioAllocations: Record<string, number> }).studioAllocations,
      ),
    );
  }
  console.log('Live WebGL handles after each catalog pass:', JSON.stringify(snapshots));
  await info.attach('GPU handle samples', {
    body: JSON.stringify(snapshots),
    contentType: 'application/json',
  });
  expect(snapshots[0].Buffer).toBeGreaterThan(0);
  for (const key of Object.keys(snapshots[0])) {
    expect(snapshots[2][key], key).toBeLessThanOrEqual(snapshots[0][key] + 2);
  }
  const clip = await player.getAttribute('data-clip');
  await canvas.evaluate((el) =>
    (el as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
  );
  await expect(page.getByText(/3D rendering unavailable/)).toBeVisible();
  await page.getByRole('button', { name: 'Retry renderer' }).click();
  await expect(player).toHaveAttribute('data-clip', clip!);
  await expect(canvas).toBeVisible();
  await expect(canvas).not.toHaveAttribute('data-original', 'yes');
  await player.getByRole('button', { name: 'Angles', exact: true }).click();
  await expect(player.getByText(/Measured on the rig/)).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});
