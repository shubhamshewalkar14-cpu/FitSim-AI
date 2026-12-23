import { fillTestCredentials } from './test-account';
import { expect, test, type Page } from '@playwright/test';
import { EXERCISE_MAP } from '../src/data/exercises';
import type { ActiveWorkoutState } from '../src/engine/workoutSession';
import catalog from '../public/models/manifest.json' with { type: 'json' };

test.use({
  launchOptions: async ({ browserName }, use) => {
    await use(browserName === 'chromium' ? { args: ['--enable-unsafe-swiftshader'] } : {});
  },
});
test.setTimeout(150_000);

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const read = (page: Page): Promise<ActiveWorkoutState> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state.activeWorkout);

async function start(page: Page, demo: boolean, browser: string, restSeconds = 4) {
  if (demo) {
    await page.goto('/login');
    await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  } else {
    await page.goto('/register');
    await page.getByPlaceholder('Jordan Taylor').fill('Advance Tester');
    await fillTestCredentials(page, 'advance-' + browser);
    await page.getByRole('button', { name: /Continue to Onboarding/ }).click();
    for (let n = 0; n < 2; n++) await button(page, 'Next').click();
    const plan = page.waitForResponse((r) => r.url().endsWith('/workout-plans/generate'));
    await page.getByRole('button', { name: /Generate My Plan/ }).click();
    expect((await plan).status()).toBe(201);
  }
  await page.getByRole('region', { name: /training statistics/ }).waitFor();
  await page.goto('/workout-session/new');
  const created =
    !demo &&
    page.waitForResponse((r) => r.url().endsWith('/workout-sessions') && r.request().method() === 'POST');
  await button(page, 'Start Quick Session').click();
  if (created) expect((await created).status()).toBe(201);
  await button(page, 'Complete Set').waitFor();
  // Use the real four-movement session. Shorten only the wait in this isolated
  // browser, leaving targets, counts, clock, auto-advance and callbacks untouched.
  const user = await page.evaluate((seconds) => {
    const saved = JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!);
    for (const slot of saved.state.activeWorkout.exerciseQueue) slot.restSeconds = seconds;
    localStorage.setItem('fitsim-ai-storage-v1', JSON.stringify(saved));
    return saved.state.profile.id;
  }, restSeconds);
  await page.reload();
  await expect(page.getByLabel('Auto Advance')).toBeChecked();
  return user;
}

for (const demo of [true, false]) {
  test(
    (demo ? 'Sample Demo' : 'Signed-in API account') + ': 4 exercises × 3 sets without manual navigation',
    async ({ page, browserName }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      if (demo) await page.setViewportSize({ width: 390, height: 844 });
      const user = await start(page, demo, browserName);
      const initial = await read(page);
      const queue = initial.exerciseQueue;
      expect(queue.map((s) => s.exerciseId)).toEqual(['barbell-squat', 'push-up', 'bicep-curl', 'plank']);
      expect(queue.map((s) => s.targetSets)).toEqual([3, 3, 3, 3]);
      const complete = button(page, 'Complete Set');
      const skip = button(page, 'Skip Rest');
      const load = page.getByLabel('External load in kilograms');
      const player = page.locator('[data-clip]');
      const summary = page.getByRole('heading', { name: 'Workout completion summary' });
      const check3D = browserName === 'chromium';
      for (const [index, slot] of queue.entries()) {
        const exercise = EXERCISE_MAP[slot.exerciseId];
        const timed = slot.exerciseId === 'plank';
        for (let n = 1; n <= slot.targetSets; n++) {
          await expect(complete).toBeEnabled({ timeout: 12000 });
          await expect(page.getByText('Set ' + n + ' of 3', { exact: true })).toBeVisible();
          await expect(page.getByRole('heading', { name: exercise.name, exact: true })).toBeVisible();
          await expect(page.getByText('Exercise ' + (index + 1) + ' of 4', { exact: true })).toBeVisible();
          await expect(page.getByText(exercise.instructions[0], { exact: true }).first()).toBeVisible();
          await expect(
            page.getByText(
              '3 sets × ' +
                slot.targetReps +
                (timed ? 's hold' : ' reps') +
                ' · ' +
                exercise.equipment.join(', '),
              { exact: true },
            ),
          ).toBeVisible();
          if (check3D) {
            const asset = catalog.exercises[slot.exerciseId as keyof typeof catalog.exercises];
            await expect(player).toHaveAttribute('data-clip', asset.animationNames[0], { timeout: 20000 });
            await expect(player.locator('canvas')).toHaveCount(1);
            await expect(button(page, 'Pause simulation')).toBeVisible();
            if (index === 0 && n === 1) await button(page, 'Pause simulation').click();
            if (index === 0 && n === 2) {
              // A changed phase proves the 3D clock resumed, not just the button label.
              const label = player.getByText('Eccentric Phase', { exact: true });
              await expect(label).toBeVisible({ timeout: 12000 });
              await expect(label).not.toBeVisible({ timeout: 12000 });
            }
          }
          const reps = page.getByLabel(timed ? 'Hold seconds' : 'Repetitions', { exact: true });
          if (n === 1) {
            await expect(load).toHaveValue('0');
            await expect(reps).toHaveValue(String(slot.targetReps));
            if (exercise.isBodyweight) await expect(load).toBeDisabled();
            else await load.fill(index === 0 ? '25' : '12.5');
            if (!timed) await reps.fill(String(7 + index));
          }
          const previous = await read(page);
          expect(previous.currentExerciseIndex).toBe(index);
          expect(previous.loggedSets).toHaveLength(index * 3 + n - 1);
          if (index === 0 && n === 1) await complete.dblclick();
          else await complete.click();
          await expect(complete).toBeDisabled();
          await expect(skip).toBeVisible();
          const rest = await read(page);
          expect(rest.loggedSets).toHaveLength(index * 3 + n);
          expect(rest.loggedSets.at(-1)).toMatchObject({
            exerciseId: slot.exerciseId,
            queueIndex: index,
            setNumber: n,
            reps: timed ? 0 : 7 + index,
            weightKg: index === 0 ? 25 : index === 2 ? 12.5 : 0,
            ...(timed ? { durationSeconds: 40 } : {}),
          });
          expect(rest).toMatchObject({
            currentExerciseIndex: index,
            pendingAdvance: true,
            restRunning: true,
            autoAdvance: true,
          });
          if (n < 3)
            await expect(page.getByText(/Next set starts in/)).toContainText('Set ' + (n + 1) + ' of 3');
          else if (index < 3)
            await expect(page.getByText(/Next exercise starts in/)).toContainText(
              EXERCISE_MAP[queue[index + 1].exerciseId].name,
            );
          else await expect(page.getByText(/Workout summary starts in/)).toBeVisible();
          if (index === 0 && n === 3) {
            await page.locator('button[aria-current=step]').click();
            expect((await read(page)).restToken).toBe(rest.restToken);
          }
          if (index === 1 && n === 3) await page.reload();
          const natural = index === 0 || (index === 1 && n === 3) || (index === 3 && n === 3);
          if (!natural) await skip.click();
          if (index === 3 && n === 3) await expect(summary).toBeVisible({ timeout: 12000 });
          else await expect(complete).toBeEnabled({ timeout: 12000 });
          const after = await read(page);
          expect(after.currentExerciseIndex).toBe(n === 3 && index < 3 ? index + 1 : index);
          expect(after.restRunning).toBe(false);
          expect(after.pendingAdvance).toBe(false);
          expect(after.loggedSets).toHaveLength(index * 3 + n);
          if (natural)
            expect(await page.evaluate(() => Date.now())).toBeGreaterThanOrEqual(rest.restEndsAtMs!);
        }
      }
      await page.reload();
      await expect(summary).toBeVisible();
      await expect(page.getByText(/12 sets completed/)).toBeVisible();
      const ids = (await read(page)).loggedSets.map((s) => s.id);
      expect(new Set(ids).size).toBe(12);
      const saved =
        !demo && page.waitForResponse((r) => r.url().endsWith('/' + initial.sessionId + '/complete'));
      await button(page, 'Complete & Save Workout').click();
      await expect(page).toHaveURL(/\/progress$/);
      if (saved) {
        expect((await saved).status()).toBe(200);
        const response = await page.request.get('http://127.0.0.1:8001/api/v1/workout-sessions', {
          headers: { 'X-Dev-User-Id': user },
        });
        const session = (await response.json()).find((s: { id: string }) => s.id === initial.sessionId);
        expect(session.status).toBe('completed');
        expect(session.sets.map((s: { id: string }) => s.id).sort()).toEqual([...ids].sort());
      }
      const local = await page.evaluate(
        (id) =>
          JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state.sessions.filter(
            (s: { id: string }) => s.id === id,
          ),
        initial.sessionId,
      );
      expect(local).toHaveLength(1);
      expect(local[0].status).toBe('completed');
      expect(local[0].sets).toHaveLength(12);
      expect(errors).toEqual([]);
    },
  );
}

test('re-enabling Auto Advance releases an elapsed rest; the timer survives leaving the route', async ({
  page,
  browserName,
}) => {
  await start(page, true, browserName);
  const complete = button(page, 'Complete Set');
  const auto = page.getByLabel('Auto Advance');
  for (let i = 0; i < 2; i++) {
    await complete.click();
    await button(page, 'Skip Rest').click();
  }
  await auto.uncheck();
  await complete.click();
  await expect(button(page, 'Continue to next exercise')).toBeVisible({ timeout: 9000 });
  await page.reload();
  await expect(auto).not.toBeChecked();
  await auto.check();
  await expect(page.getByText('Set 1 of 3', { exact: true })).toBeVisible();
  expect((await read(page)).currentExerciseIndex).toBe(1);
  await complete.click();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  await expect.poll(async () => (await read(page)).pendingAdvance, { timeout: 9000 }).toBe(false);
  await page.getByRole('link', { name: 'Resume workout', exact: true }).click();
  await expect(page.getByText('Set 2 of 3', { exact: true })).toBeVisible();
  expect((await read(page)).loggedSets).toHaveLength(4);
});

test('another open workout tab cannot restore an old rest or overwrite newer sets', async ({
  page,
  browserName,
}) => {
  // Give both WebGL contexts time to render the skip control before real expiry.
  await start(page, true, browserName, 15);
  const second = await page.context().newPage();
  await second.goto(page.url());
  const complete = button(page, 'Complete Set');
  await button(second, 'Complete Set').waitFor();
  await complete.click();
  await expect(button(second, 'Skip Rest')).toBeVisible({ timeout: 10000 });
  const deadline = (await read(second)).restEndsAtMs!;
  await button(page, 'Skip Rest').click();
  await expect(second.getByText('Set 2 of 3', { exact: true })).toBeVisible();
  expect(await second.evaluate(() => Date.now())).toBeLessThan(deadline);
  await complete.click();
  await button(page, 'Skip Rest').click();
  await second.bringToFront();
  await expect(second.getByText('Set 3 of 3', { exact: true })).toBeVisible();
  await button(second, 'Complete Set').click();
  await expect(page.getByText(/Next exercise starts in/)).toContainText('Push-Up');
  for (const tab of [second, page]) {
    await expect(tab.getByRole('heading', { name: 'Push-Up', exact: true })).toBeVisible({ timeout: 30000 });
  }
  // Reload in the foreground. The route is lazy-loaded and may still be showing
  // the workspace skeleton after navigation, especially with two WebGL contexts.
  await page.bringToFront();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Push-Up', exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('Set 1 of 3', { exact: true })).toBeVisible();
  const restored = await read(page);
  expect(restored.currentExerciseIndex).toBe(1);
  expect(restored.loggedSets).toHaveLength(3);
  await second.close();
});
