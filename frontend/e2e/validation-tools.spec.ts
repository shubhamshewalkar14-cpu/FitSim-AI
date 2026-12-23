import { expect, test } from '@playwright/test';

test('local posture benchmark reports missing detections without adding workout records', async ({
  page,
}) => {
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
    name: 'synthetic-tracking-loss.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        schemaVersion: 1,
        source: 'synthetic',
        exerciseId: 'bicep-curl',
        annotator: 'Automated fixture',
        conditions: { device: 'synthetic', view: 'front', lighting: 'none', participantGroup: 'none' },
        width: 640,
        height: 480,
        expectedRepEndTimesMs: [500],
        frames: [
          { timestampMs: 0, landmarks: [] },
          { timestampMs: 1000, landmarks: [] },
        ],
      }),
    ),
  });
  await expect(page.getByText('Annotated: 1 · Counted: 0')).toBeVisible();
  await expect(
    page.getByText('Synthetic regression only; not camera accuracy evidence.', { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state;
      return { sessions: state.sessions.length, poses: state.poseSummaries.length };
    }),
  ).toEqual(before);
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Sync recovery' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('benchmark keeps split reports private and rejects overlapping participants', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/live-trainer');
  const file = (id: string, participant: string, split: string) => ({
    name: id + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        schemaVersion: 1,
        source: 'synthetic',
        exerciseId: 'bicep-curl',
        annotator: 'test-only',
        recordingId: id,
        participantId: participant,
        split,
        conditions: { device: 'lab', view: 'front', lighting: 'none', participantGroup: 'fixture' },
        width: 640,
        height: 480,
        expectedRepEndTimesMs: [500],
        frames: [
          { timestampMs: 0, landmarks: [], expectedWarning: true },
          { timestampMs: 1000, landmarks: [] },
        ],
      }),
    ),
  });
  const input = page.getByLabel('Annotated posture recording');
  const first = file('first-recording', 'person-1', 'development');
  const second = file('second-recording', 'person-2', 'held-out');
  await input.setInputFiles([first, second]);
  await expect(page.getByRole('heading', { name: /Held-out/ })).toBeVisible();
  await page.getByText('Breakdown by exercise and conditions').last().click();
  await expect(page.getByRole('region', { name: 'held-out comparison' })).toContainText('view: front');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const download = page.waitForEvent('download');
  const button = page.getByRole('button', { name: 'Download aggregate JSON' });
  await button.click();
  const result = await download;
  const text = (await import('node:fs/promises')).readFile(await result.path(), 'utf8');
  expect(await text).not.toMatch(/person-|first-recording|second-recording|test-only|landmarks/);
  expect(JSON.parse(await text).splits[1].overall.missed).toBe(1);
  await input.setInputFiles([first, file('third-recording', 'person-1', 'held-out')]);
  await expect(page.getByRole('alert').filter({ hasText: 'same participant' })).toBeVisible();
  await expect(button).toHaveCount(0);
});
