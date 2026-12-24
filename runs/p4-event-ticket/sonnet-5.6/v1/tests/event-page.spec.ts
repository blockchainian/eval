import { expect, test } from '@playwright/test';
import { resetMockApi } from './reset-mock-api';

test.beforeEach(async ({ request }) => {
  await resetMockApi(request);
});

test.afterAll(async ({ playwright }) => {
  const request = await playwright.request.newContext();
  await resetMockApi(request);
  await request.dispose();
});

test.describe('Event page', () => {
  test('binds API content on first render', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ruby SG November Meetup');
    await expect(page.getByText('Wednesday, November 13')).toBeVisible();
    await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
    await expect(page.getByRole('link', { name: /ARC 380/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
    await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Onur Ozer on X' })).toBeVisible();
    await expect(page.getByText('RubySG Meetups', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
  });
});
