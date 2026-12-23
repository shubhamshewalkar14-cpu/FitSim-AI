import { expect, test, type Page } from '@playwright/test';
import type { WorkoutPlan } from '../src/types/fitness';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const log = (page: Page) => page.getByRole('log', { name: 'Coach conversation' });
const state = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('fitsim-ai-storage-v1')!).state);
const activePlan = async (page: Page): Promise<WorkoutPlan> =>
  (await state(page)).workoutPlans.find((plan: WorkoutPlan) => plan.isActive);
async function ask(page: Page, question: string) {
  const input = page.getByLabel('Message your coach');
  await input.fill(question);
  await input.press('Enter');
  await expect(log(page).getByText(question, { exact: true }).last()).toBeAttached();
}
async function demo(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: /Continue in Demo Mode/ }).click();
  await page.getByRole('region', { name: /training statistics/ }).waitFor();
  await page.goto('/ai-coach');
  await page.getByLabel('Message your coach').waitFor();
}

test('coach previews equipment swaps and schedule changes; both can be undone', async ({ page }) => {
  await demo(page);
  const before = await activePlan(page);
  const sessions = (await state(page)).sessions;
  await page.getByRole('button', { name: /Find a replacement/ }).click();
  await expect(log(page)).toContainText('Bench Press → Push-Up');
  await button(page, 'Review workout').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Replaces Bench Press');
  expect(await activePlan(page)).toEqual(before);
  await dialog.getByText('Save substitutions to my weekly plan').click();
  await button(page, 'Confirm substitutions').click();
  await expect(page.getByText(/Substitutions saved/)).toBeVisible();
  expect(await activePlan(page)).not.toEqual(before);
  await button(page, 'Undo').click();
  expect(await activePlan(page)).toEqual(before);
  await ask(page, 'Move Monday to Tuesday');
  await log(page).getByRole('button', { name: 'Review schedule' }).click();
  await expect(dialog.getByLabel('From day')).toHaveValue('Mon');
  await expect(dialog.getByLabel('To day')).toHaveValue('Tue');
  expect(await activePlan(page)).toEqual(before);
  await button(page, 'Confirm schedule').click();
  expect((await activePlan(page)).days[1].id).toBe(before.days[0].id);
  await button(page, 'Undo').click();
  expect(await activePlan(page)).toEqual(before);
  expect((await state(page)).sessions).toEqual(sessions);
  expect((await state(page)).activeWorkout).toBeFalsy();
});

test('mobile check-in, one-off targets, refresh and resume preserve the original session', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page);
  const before = await activePlan(page);
  await expect(button(page, 'Send message')).toBeInViewport({ ratio: 1 });
  const input = page.getByLabel('Message your coach');
  await input.fill('Draft question');
  await button(page, 'Go lighter').click();
  await button(page, '30 min at home').click();
  await expect(input).toHaveValue('Draft question');
  await button(page, 'Review workout').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Lighter targets');
  await expect(dialog).toContainText('2 × 32s');
  await expect(dialog).toContainText('2 × 8 reps');
  expect((await state(page)).activeWorkout).toBeFalsy();
  await button(page, 'Confirm & start').click();
  await expect(page).toHaveURL(/workout-session\//);
  const workout = (await state(page)).activeWorkout;
  expect(workout.exerciseQueue[1]).toMatchObject({ exerciseId: 'plank', targetSets: 2, targetReps: 32 });
  expect(workout.planId).toBeUndefined();
  expect(workout.dayId).toBeUndefined();
  await page.goto('/ai-coach');
  await expect(button(page, 'Go lighter')).toHaveAttribute('aria-pressed', 'true');
  await ask(page, 'Start my workout');
  await expect(log(page)).toContainText('already have a workout');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await log(page).getByRole('link', { name: 'Resume workout' }).last().click();
  await expect(page).toHaveURL(new RegExp(workout.sessionId + '$'));
  expect((await state(page)).activeWorkout.sessionId).toBe(workout.sessionId);
  expect(await activePlan(page)).toEqual(before);
});

test('movement deep links, performance history and safety take precedence over starting', async ({
  page,
}) => {
  await demo(page);
  await ask(page, 'Show me how to squat');
  await expect(log(page).getByRole('link', { name: 'View in 3D' })).toHaveAttribute(
    'href',
    '/simulation/barbell-squat',
  );
  await expect(log(page).getByRole('link', { name: 'Exercise guide' })).toHaveAttribute(
    'href',
    '/exercise/barbell-squat',
  );
  await ask(page, 'How did I do last time on plank?');
  await expect(log(page)).toContainText('Longest hold: 45s');
  await button(page, 'Rest').click();
  await ask(page, 'Start a workout');
  await expect(log(page)).toContainText('Recovery is selected');
  await button(page, 'Ready').click();
  await ask(page, 'I have sharp pain, start a workout');
  await expect(log(page)).toContainText('Stop the activity');
  await expect(log(page).getByRole('button', { name: 'Review workout' })).toHaveCount(0);
  expect((await state(page)).activeWorkout).toBeFalsy();
  await page.reload();
  await expect(log(page)).toContainText('Longest hold: 45s');
});

test('account chat, failed deletion, schedule sync and detached workout use the real test API', async ({
  page,
  browserName,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/register');
  await page.getByPlaceholder('Jordan Taylor').fill('Coach Athlete');
  await page.getByPlaceholder('you@example.com').fill('coach-' + browserName + '@fitsim.test');
  await page.getByPlaceholder('Minimum 6 characters').fill('password123');
  await page.getByRole('button', { name: /Continue to Onboarding/ }).click();
  for (let n = 0; n < 2; n++) await button(page, 'Next').click();
  await button(page, 'No equipment').click();
  const created = page.waitForResponse((r) => r.url().endsWith('/workout-plans/generate'));
  await page.getByRole('button', { name: /Generate My Plan/ }).click();
  expect((await created).status()).toBe(201);
  await page.getByRole('region', { name: /training statistics/ }).waitFor();
  await page.goto('/ai-coach');
  const posted = page.waitForResponse(
    (r) => r.url().endsWith('/coach/chat') && r.request().method() === 'POST',
  );
  await ask(page, 'Explain Barbell Squat form');
  const answer = await (await posted).json();
  expect(answer.source).toBe('deterministic_fallback');
  await expect(log(page)).toContainText('Breathing:');
  expect((await state(page)).coachConversationId).toBe(answer.conversation_id);
  const endpoint = '**/coach/conversations/' + answer.conversation_id;
  await page.route(endpoint, (route) => route.abort());
  await button(page, 'Clear chat').click();
  await button(page, 'Delete conversation').click();
  await expect(page.getByText(/Could not confirm deletion/)).toBeVisible();
  await expect(log(page)).toContainText('Breathing:');
  await page.unroute(endpoint);
  const deleted = page.waitForResponse(
    (r) =>
      r.url().endsWith('/coach/conversations/' + answer.conversation_id) && r.request().method() === 'DELETE',
  );
  await button(page, 'Clear chat').click();
  await button(page, 'Delete conversation').click();
  expect((await deleted).status()).toBe(200);
  await expect(log(page)).toContainText('How can I help');
  expect((await state(page)).coachConversationId).toBeUndefined();
  await page.route('**/coach/chat', (route) => route.abort());
  await ask(page, 'Explain plank form');
  await expect(log(page)).toContainText('Offline guidance');
  await expect(log(page)).toContainText('Breathing:');
  expect((await state(page)).coachConversationId).toBeUndefined();
  await page.unroute('**/coach/chat');
  await button(page, 'My schedule').click();
  await log(page).getByRole('button', { name: 'Review schedule' }).click();
  const put = () =>
    page.waitForResponse((r) => r.url().endsWith('/schedule') && r.request().method() === 'PUT');
  const saved = put();
  await button(page, 'Confirm schedule').click();
  expect((await saved).status()).toBe(200);
  const reversed = put();
  await button(page, 'Undo').click();
  expect((await reversed).status()).toBe(200);
  await button(page, '30 min at home').click();
  await log(page).getByRole('button', { name: 'Review workout' }).click();
  const started = page.waitForResponse(
    (r) => r.url().endsWith('/workout-sessions') && r.request().method() === 'POST',
  );
  await button(page, 'Confirm & start').click();
  const response = await started;
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON()).not.toHaveProperty('day_id');
  expect(response.request().postDataJSON()).not.toHaveProperty('plan_id');
  await expect(page).toHaveURL(/workout-session\//);
  expect(errors).toEqual([]);
});
