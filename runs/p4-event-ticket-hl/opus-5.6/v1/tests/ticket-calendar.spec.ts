import { expect, test } from '@playwright/test';
import { fetchEvent, fetchTicket, resetMockApi } from './support/mock-api';
import { openDialog } from './support/open-dialog';

test.beforeEach(async () => {
  await resetMockApi();
});

test.describe('Ticket QR code dialog', () => {
  test('shows the ticket and returns focus after Escape', async ({ page }) => {
    const ticket = await fetchTicket();
    await page.goto('/');

    const qrCodeButton = page.getByRole('button', { name: 'Show ticket QR code' });
    const ticketDialog = await openDialog(page, qrCodeButton, ticket.eventTitle);

    // QR code image
    const qrCodeImage = ticketDialog.getByRole('img', {
      name: `Ticket QR code for ${ticket.eventTitle}`,
    });
    await expect(qrCodeImage).toBeVisible();
    await expect
      .poll(() => qrCodeImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);

    // Attendee
    await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

    // Dismissal
    await page.keyboard.press('Escape');
    await expect(ticketDialog).toBeHidden();
    await expect(qrCodeButton).toBeFocused();
  });
});

test.describe('Calendar download', () => {
  test('serves the event as an iCalendar attachment', async ({ request }) => {
    const event = await fetchEvent();

    const response = await request.get('/api/calendar');
    const calendar = await response.text();

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['content-disposition']).toContain('attachment');
    expect(calendar).toContain('BEGIN:VCALENDAR');
    expect(calendar).toContain(event.title);
  });

  test('downloads the calendar file from Add to Calendar', async ({ page }) => {
    await page.goto('/');

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Add to Calendar' }).click();
    const download = await downloadPromise;

    expect(new URL(download.url()).pathname).toBe('/api/calendar');
    expect(await download.failure()).toBeNull();
  });
});
