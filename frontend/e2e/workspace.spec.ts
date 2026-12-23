import { expect, test } from '@playwright/test';

test('workspace navigation adapts across desktop and mobile without losing preferences', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await expect(page.getByRole('region', { name: "This week's training statistics" })).toBeVisible();
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await expect(page.locator('#desktop-sidebar')).toHaveCSS('width', '80px');
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Quick start workout' })).toBeVisible();
  await expect(page.locator('button.bg-accent').first()).toHaveCSS('color', 'rgb(9, 9, 11)');
  await page.screenshot({ path: 'test-results/workspace-desktop-light.png', fullPage: true, animations: 'disabled' });
  await page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: 'Exercises', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Exercise Library' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search exercises', exact: true }).fill('no-such-exercise');
  await expect(page.getByRole('heading', { name: 'No matching exercises' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset Filters' }).click();
  await expect(page.getByRole('heading', { name: 'No matching exercises' })).not.toBeVisible();
  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Workspace navigation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close navigation menu' })).toBeFocused();
    const drawer = page.getByRole('navigation', { name: 'Drawer navigation' });
    await expect(drawer.getByRole('link', { name: 'Overview', exact: true })).toBeVisible();
    await drawer.getByRole('link', { name: 'Overview', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
    await expect(page).toHaveURL(/dashboard$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeFocused();
  }
  await page.screenshot({ path: 'test-results/workspace-mobile-light.png', fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  for (const route of ['/workout-planner', '/nutrition', '/progress', '/exercise-library', '/simulation/barbell-squat', '/live-trainer', '/muscle-explorer', '/ai-coach', '/profile', '/settings']) {
    await page.goto(route);
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `horizontal overflow at ${route}`).toBe(true);
  }
  await page.goto('/dashboard');
  await expect(page.getByRole('region', { name: "This week's training statistics" })).toBeVisible();
  await page.screenshot({ path: 'test-results/workspace-mobile-dark.png', fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(page.locator('#desktop-sidebar')).toHaveCSS('width', '248px');
  expect(errors).toEqual([]);
});
