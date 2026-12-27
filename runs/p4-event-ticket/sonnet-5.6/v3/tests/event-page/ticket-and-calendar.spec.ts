import { expect, openEventPage, test } from '../support/event-test';

test.describe('Ticket pass', () => {
  test('shows the QR code and attendee, then closes with Escape', async ({ page }) => {
    await openEventPage(page);

    await page.getByRole('button', { name: 'Show ticket QR code' }).click();
    const ticketDialog = page.getByRole('dialog', { name: 'Ruby SG November Meetup' });

    await expect(ticketDialog.getByRole('img', { name: 'Ticket QR code' })).toBeVisible();
    await expect(ticketDialog.getByText('Alex Smith')).toBeVisible();
    await expect(ticketDialog.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });
});

test.describe('Calendar download', () => {
  test('serves an ics file from the Add to Calendar link', async ({ page, request }) => {
    await openEventPage(page);
    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await request.get('/api/calendar');
    const calendarText = await calendarResponse.text();

    expect(calendarResponse.status()).toBe(200);
    expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
    expect(calendarResponse.headers()['content-disposition']).toContain('.ics');
    expect(calendarText).toContain('BEGIN:VCALENDAR');
    expect(calendarText).toContain('SUMMARY:Ruby SG November Meetup');
  });
});
