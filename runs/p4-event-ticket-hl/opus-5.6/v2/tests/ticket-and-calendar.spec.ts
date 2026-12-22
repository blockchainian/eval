import { expect, openEventPage, test } from './support/event-page';

test.describe('Ticket dialog', () => {
  test('shows the QR code and attendee details', async ({ page, mockEventApi }) => {
    const ticket = await mockEventApi.fetchTicket();
    await openEventPage(page);

    await page.getByRole('button', { name: 'Show ticket QR code', exact: true }).click();

    const ticketDialog = page.getByRole('dialog', { name: ticket.eventTitle, exact: true });
    const qrCodeImage = ticketDialog.getByRole('img', { name: 'Ticket QR code', exact: true });
    await expect(qrCodeImage).toBeVisible();
    await expect(qrCodeImage).not.toHaveJSProperty('naturalWidth', 0);
    await expect(ticketDialog).toContainText(ticket.attendeeName);
    await expect(ticketDialog).toContainText(ticket.attendeeEmail);
  });

  test('closes with Escape and returns focus to the QR code button', async ({ page, mockEventApi }) => {
    const ticket = await mockEventApi.fetchTicket();
    await openEventPage(page);
    const qrCodeButton = page.getByRole('button', { name: 'Show ticket QR code', exact: true });
    const ticketDialog = page.getByRole('dialog', { name: ticket.eventTitle, exact: true });
    await qrCodeButton.click();
    await expect(ticketDialog).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
    await expect(qrCodeButton).toBeFocused();
  });
});

test.describe('Calendar download', () => {
  test('downloads a file named after the event from the Add to Calendar link', async ({ page, mockEventApi }) => {
    const event = await mockEventApi.fetchEvent();
    await openEventPage(page);
    const calendarLink = page.getByRole('link', { name: 'Add to Calendar', exact: true });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const downloadPromise = page.waitForEvent('download');
    await calendarLink.click();
    const calendarDownload = await downloadPromise;

    expect(calendarDownload.suggestedFilename()).toBe(`${event.slug}.ics`);
  });

  test('serves the event as an iCalendar file', async ({ request, mockEventApi }) => {
    const event = await mockEventApi.fetchEvent();
    const expectedCalendarFile = await mockEventApi.fetchCalendarFile();

    const response = await request.get('/api/calendar');
    const calendarFile = await response.text();

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(calendarFile).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
    expect(calendarFile).toContain(`SUMMARY:${event.title}`);
    expect(calendarFile).toBe(expectedCalendarFile);
  });
});
