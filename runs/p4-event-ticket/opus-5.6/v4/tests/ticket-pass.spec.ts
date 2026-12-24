import { expect, openEventPage, readEvent, readTicket, test } from './support/mock-api';

test.describe('Ticket pass', () => {
  test('shows the QR code and attendee details, then closes with Escape', async ({
    page,
    request,
  }) => {
    const ticket = await readTicket(request);
    await openEventPage(page);

    await page.getByRole('button', { name: 'Ticket QR Code' }).click();

    const ticketDialog = page.getByRole('dialog', { name: 'Your Ticket' });
    const qrCodeImage = ticketDialog.getByRole('img', { name: 'Ticket QR code' });
    await expect(qrCodeImage).toBeVisible();
    await expect(qrCodeImage).not.toHaveJSProperty('naturalWidth', 0);
    await expect(ticketDialog.getByText(ticket.eventTitle)).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });
});

test.describe('Calendar download', () => {
  test('serves a valid calendar file from the Add to Calendar link', async ({
    page,
    request,
  }) => {
    const event = await readEvent(request);
    await openEventPage(page);

    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await page.request.get('/api/calendar');
    const calendarText = await calendarResponse.text();

    expect(calendarResponse.status()).toBe(200);
    expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
    expect(calendarText).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(calendarText).toContain(`SUMMARY:${event.title}`);
    expect(calendarText.trimEnd()).toMatch(/END:VCALENDAR$/);
  });
});
