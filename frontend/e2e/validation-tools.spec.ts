import { expect, test } from '@playwright/test';

test('local posture benchmark reports missing detections without adding workout records', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await page.goto('/live-trainer');
  const before = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state;
    return { sessions: state.sessions.length, poses: state.poseSummaries.length };
  });
  await page.getByLabel('Annotated posture recording').setInputFiles({
    name: 'synthetic-tracking-loss.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, source: 'synthetic', exerciseId: 'bicep-curl',
      annotator: 'Automated fixture', conditions: { device: 'synthetic', view: 'front', lighting: 'none', participantGroup: 'none' },
      width: 640, height: 480, expectedRepEndTimesMs: [500],
      frames: [{ timestampMs: 0, landmarks: [] }, { timestampMs: 1000, landmarks: [] }] })),
  });
  await expect(page.getByText('Annotated: 1 · Counted: 0')).toBeVisible();
  await expect(page.getByText('Synthetic regression only; not camera accuracy evidence.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state;
    return { sessions: state.sessions.length, poses: state.poseSummaries.length };
  })).toEqual(before);
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Sync recovery' })).toBeVisible();
  expect(errors).toEqual([]);
});
