import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';

// The disposable API is shared by browsers, workers and repeated test runs.
// Never reuse a registered address or point a test at a real mail domain.
export async function fillTestCredentials(page: Page, prefix: string) {
  await page.getByPlaceholder('you@example.com').fill(`${prefix}-${randomUUID()}@fitsim.test`);
  await page.getByPlaceholder('Minimum 6 characters').fill(randomUUID());
}
