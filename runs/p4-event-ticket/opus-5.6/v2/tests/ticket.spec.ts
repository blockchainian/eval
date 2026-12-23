import { expect, openEventPage, test } from './support/fixtures';

test.describe('Ticket pass', () => {
  test('shows the QR code with attendee details and closes with Escape', async ({
    page,
    mockApi,
  }) => {
    const ticket = await mockApi.fetchTicket();
    const ticketDialog = page.getByRole('dialog', { name: 'Ticket QR Code' });
    const qrCode = ticketDialog.getByRole('img', {
      name: `Ticket QR code for ${ticket.eventTitle}`,
    });

    await openEventPage(page);
    await page.getByRole('button', { name: 'Ticket QR Code' }).click();

    await expect(qrCode).toBeVisible();
    await expect
      .poll(() => qrCode.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect(ticketDialog.getByText(ticket.eventTitle, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });
});

test.describe('Calendar download', () => {
  test('serves the event as an iCalendar file', async ({ page, initialEvent }) => {
    await openEventPage(page);
    await expect(page.getByRole('link', { name: 'Add to Calendar' })).toHaveAttribute(
      'href',
      '/api/calendar',
    );

    const response = await page.request.get('/api/calendar');
    const calendarLines = (await response.text()).trimEnd().split('\r\n');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(calendarLines.at(0)).toBe('BEGIN:VCALENDAR');
    expect(calendarLines).toContain(`SUMMARY:${initialEvent.title}`);
    expect(calendarLines.at(-1)).toBe('END:VCALENDAR');
  });
});
