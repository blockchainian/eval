import { expect } from '@playwright/test';
import { test } from './support/mock-api';

const ATTENDEE_EMAIL = 'alexsmith.mobbin+1@gmail.com';

test.describe('Ticket modal', () => {
  for (const trigger of ['Show ticket QR code', 'Open wallet pass']) {
    test(`opens from "${trigger}", shows the ticket and closes on Escape`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: trigger }).click();

      const dialog = page.getByRole('dialog', { name: 'Ruby SG November Meetup' });
      await expect(dialog).toBeVisible();

      const qrImage = dialog.getByRole('img', { name: 'Ticket QR code' });
      await expect(qrImage).toHaveAttribute('src', /ticket-qr\.png/);
      await expect
        .poll(() => qrImage.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth))
        .toBeGreaterThan(0);

      await expect(dialog.getByText('Name', { exact: true })).toBeVisible();
      await expect(dialog.getByText('Alex Smith', { exact: true })).toBeVisible();
      await expect(dialog.getByText('Email', { exact: true })).toBeVisible();
      await expect(dialog.getByText(ATTENDEE_EMAIL, { exact: true })).toBeVisible();
      await expect(dialog.getByTitle(ATTENDEE_EMAIL)).toHaveText(ATTENDEE_EMAIL);

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  }
});

test.describe('Calendar download', () => {
  test('GET /api/calendar serves a valid ics file', async ({ request }) => {
    const response = await request.get('/api/calendar');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');

    const disposition = response.headers()['content-disposition'];
    expect(disposition).toContain('attachment');
    expect(disposition).toContain('.ics');

    const body = await response.text();
    expect(body.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(body).toContain('SUMMARY:Ruby SG November Meetup');
    expect(body).toContain('END:VCALENDAR');
  });

  test('Add to Calendar downloads an .ics file', async ({ page }) => {
    await page.goto('/');

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Add to Calendar' }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.ics$/);
  });
});
