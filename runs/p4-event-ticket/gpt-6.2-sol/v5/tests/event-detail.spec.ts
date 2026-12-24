import { expect, test } from '@playwright/test';
import { readEvent, readTicket } from './event-api';

test.describe('Event detail', () => {
  test('renders the event and active registration from the API', async ({ page, request }) => {
    const event = await readEvent(request);

    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.title, level: 1 })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute(
      'href',
      event.venue.mapUrl,
    );
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(page.getByText(event.going.summaryText, { exact: true })).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }
    await expect(page.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText(event.registration.confirmationMessage, { exact: true })).toBeVisible();
  });

  test('opens a loaded QR pass with attendee details and dismisses it with Escape', async ({
    page,
    request,
  }) => {
    const ticket = await readTicket(request);
    await page.goto('/');

    const ticketButton = page.getByRole('button', { name: 'Ticket QR Code' });
    await ticketButton.click();

    const ticketDialog = page.getByRole('dialog', { name: 'Ticket QR Code' });
    const qrImage = ticketDialog.getByRole('img', { name: 'Ticket QR code' });
    await expect(ticketDialog).toBeVisible();
    await expect(qrImage).toBeVisible();
    await expect.poll(() => qrImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    const loadedAsset = await qrImage.evaluate((image: HTMLImageElement) => {
      const imageUrl = new URL(image.currentSrc);
      return imageUrl.searchParams.get('url') ?? imageUrl.pathname;
    });
    expect(loadedAsset).toBe(ticket.qrCodeImageUrl);
    await expect(ticketDialog.getByText(ticket.eventTitle, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(ticketDialog).toBeHidden();
    await expect(ticketButton).toBeFocused();
  });

  test('links to a calendar attachment with the scheduled event', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toMatch(/^text\/calendar\b/);
    expect(response.headers()['content-disposition']).toMatch(/^attachment;.*\.ics\b/i);

    const calendar = await response.text();
    const lines = calendar.trim().split(/\r?\n/);
    expect(lines.at(0)).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    expect(lines).toEqual(expect.arrayContaining([
      'VERSION:2.0',
      'BEGIN:VEVENT',
      `SUMMARY:${event.title}`,
      `DTSTART:${formatCalendarDate(event.schedule.startAt)}`,
      `DTEND:${formatCalendarDate(event.schedule.endAt)}`,
      'END:VEVENT',
    ]));
  });
});

test.describe('Event layout', () => {
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const { name, width, height } of viewports) {
    test(`keeps the ${name} layout stable without horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);

      const layoutShift = await page.evaluate(async () => {
        await document.fonts.ready;
        return new Promise<number>((resolve) => {
          type LayoutShift = PerformanceEntry & { value: number; hadRecentInput: boolean };
          let score = 0;
          const accumulateShifts = (entries: PerformanceEntry[]) => {
            for (const entry of entries as LayoutShift[]) {
              if (!entry.hadRecentInput) {
                score += entry.value;
              }
            }
          };

          const observer = new PerformanceObserver((entries) => accumulateShifts(entries.getEntries()));
          observer.observe({ type: 'layout-shift', buffered: true });
          requestIdleCallback(() => {
            accumulateShifts(observer.takeRecords());
            observer.disconnect();
            resolve(score);
          });
        });
      });
      expect(layoutShift).toBeLessThanOrEqual(0.05);
    });
  }

  test('opens collapsed navigation from the mobile header', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
    await expect(menuButton).toBeVisible();
    await expect(page.getByRole('link', { name: 'Calendars', exact: true })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Discover', exact: true })).toBeHidden();

    await menuButton.click();
    const navigationDialog = page.getByRole('dialog');
    await expect(navigationDialog.getByRole('link', { name: 'Calendars', exact: true })).toBeVisible();
    await expect(navigationDialog.getByRole('link', { name: 'Discover', exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(navigationDialog).toBeHidden();
    await expect(menuButton).toBeFocused();
  });
});

function formatCalendarDate(timestamp: string) {
  return new Date(timestamp).toISOString().replace(/[-:]|\.\d{3}/g, '');
}
