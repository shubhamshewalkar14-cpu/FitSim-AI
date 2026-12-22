import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });
test.setTimeout(150000);

for (const [width, height, dpr] of [
  [1450, 955, 1],
  [390, 844, 2],
]) {
  test('WebGL draw sampling and idle check at ' + width + 'px', async ({ browser, baseURL }, info) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width, height },
      deviceScaleFactor: dpr,
    });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        const stats = { frames: 0, rendered: false };
        Object.assign(window, { renderStats: stats });
        const prototype = WebGL2RenderingContext.prototype;
        const draw = prototype.drawElements;
        prototype.drawElements = function (...args: Parameters<typeof draw>) {
          stats.rendered = true;
          return draw.apply(this, args);
        };
        const count = () => {
          if (stats.rendered) stats.frames++;
          stats.rendered = false;
          requestAnimationFrame(count);
        };
        requestAnimationFrame(count);
      });
      await page.goto('/login');
      await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
      await expect(page).toHaveURL(/dashboard/);
      await page.goto('/simulation/barbell-squat');
      await expect(page.locator('[data-clip]')).toBeVisible({ timeout: 25000 });
      const sample = (ms: number) =>
        page.evaluate(async (duration) => {
          const stats = (window as Window & typeof globalThis & { renderStats: { frames: number } })
            .renderStats;
          const start = performance.now(),
            before = stats.frames;
          await new Promise((resolve) => setTimeout(resolve, duration));
          const seconds = (performance.now() - start) / 1000;
          return {
            frames: stats.frames - before,
            seconds,
            fps: +((stats.frames - before) / seconds).toFixed(1),
          };
        }, ms);
      await page.waitForTimeout(2000);
      const playing = await sample(4500);
      await page.getByRole('button', { name: 'Pause simulation', exact: true }).click();
      await page.waitForTimeout(1200);
      const paused = await sample(1500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const result = { width, height, dpr, playing, paused, overflow };
      await info.attach('render-sample', { body: JSON.stringify(result), contentType: 'application/json' });
      console.log('Draw sample', JSON.stringify(result));
      expect(playing.frames).toBeGreaterThan(0);
      expect(paused.frames).toBeLessThanOrEqual(2);
      expect(overflow).toBeLessThanOrEqual(0);
    } finally {
      await context.close();
    }
  });
}
