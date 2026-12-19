import { expect, test } from '@playwright/test';
import { fetchMockEvent, resetMockApi } from './support/mock-api';

test.describe('Ticket QR code pass', () => {
  test.beforeEach(async () => {
    await resetMockApi();
  });

  test('opens from the QR button, shows ticket data and closes with Escape', async ({ page }) => {
    const event = await fetchMockEvent();

    await page.goto('/');
    await page.getByRole('button', { name: 'Show ticket QR code' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const qr = dialog.getByRole('img', { name: /ticket QR code/i });
    await expect(qr).toBeVisible();
    await expect
      .poll(() => qr.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth))
      .toBeGreaterThan(0);

    await expect(dialog.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(dialog.getByText('Name', { exact: true })).toBeVisible();
    await expect(dialog.getByText(event.registration.attendeeName, { exact: true })).toBeVisible();
    await expect(dialog.getByText('Email', { exact: true })).toBeVisible();
    await expect(dialog.getByText(event.registration.attendeeEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});

test.describe('Add to Calendar', () => {
  test('links to the calendar route', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('link', { name: 'Add to Calendar' })).toHaveAttribute(
      'href',
      '/api/calendar',
    );
  });

  test('serves a valid .ics file from GET /api/calendar', async ({ request }) => {
    const event = await fetchMockEvent();
    const response = await request.get('/api/calendar');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');

    const body = await response.text();
    expect(body).toContain('BEGIN:VCALENDAR');
    expect(body).toContain('BEGIN:VEVENT');
    expect(body).toContain(`SUMMARY:${event.title}`);
    expect(body.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
});
