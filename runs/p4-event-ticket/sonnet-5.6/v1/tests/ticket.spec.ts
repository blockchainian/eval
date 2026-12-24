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

test.describe('Ticket pass and calendar', () => {
  test('opens the ticket modal and closes it with Escape', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Show ticket QR code' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('img', { name: 'Ticket QR code' })).toBeVisible();
    await expect(dialog.getByText('Alex Smith')).toBeVisible();
    await expect(dialog.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('serves the calendar file', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Add to Calendar' })).toHaveAttribute('href', '/api/calendar');

    const response = await page.request.get('/api/calendar');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    const calendarText = await response.text();
    expect(calendarText).toContain('BEGIN:VCALENDAR');
    expect(calendarText).toContain('SUMMARY:Ruby SG November Meetup');
  });
});
