import { text } from 'node:stream/consumers';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';
import type { EventDetail, EventTicket } from '@/types/event';

const apiUrl = getMockApiBaseUrl();
const eventUrl = `${apiUrl}/api/events/${DEFAULT_EVENT_SLUG}`;

test.beforeEach(resetEvent);

test.describe('Event details', () => {
  test('shows the current event and confirmed registration', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByText(event.venue.name)).toBeVisible();
    await expect(page.getByText(event.presentedBy.name)).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
  });

  test('shows a loaded QR pass with attendee details and closes on Escape', async ({
    page,
    request,
  }) => {
    const response = await request.get(`${eventUrl}/ticket`);
    await expect(response).toBeOK();
    const ticket: EventTicket = await response.json();
    await page.goto('/');

    await page.getByRole('button', { name: /qr|ticket/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(ticket.attendeeName);
    await expect(dialog).toContainText(ticket.attendeeEmail);
    const qrImage = dialog.getByRole('img', { name: /qr/i });
    await expect(qrImage).toBeVisible();
    const qrSource = await qrImage.getAttribute('src');
    expect(decodeURIComponent(qrSource ?? '')).toContain(ticket.qrCodeImageUrl);
    await expect
      .poll(() => qrImage.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('downloads an iCalendar file for this event', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const calendarLink = page.getByRole('link', { name: /add to calendar/i });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const downloadStarted = page.waitForEvent('download');
    await calendarLink.click();
    const download = await downloadStarted;
    expect(download.suggestedFilename()).toMatch(/\.ics$/);
    const calendarStream = await download.createReadStream();
    const calendar = await text(calendarStream);
    const lines = calendar.trim().split('\r\n');

    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain(`SUMMARY:${event.title}`);
    expect(lines).toContainEqual(expect.stringMatching(/^DTSTART:\d{8}T\d{6}Z$/));
    expect(lines).toContainEqual(expect.stringMatching(/^DTEND:\d{8}T\d{6}Z$/));
    expect(lines.slice(-2)).toEqual(['END:VEVENT', 'END:VCALENDAR']);
  });
});

test.describe('Event actions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.afterEach(resetEvent);

  test('toggles the community subscription', async ({ page, request }) => {
    const subscription = page.getByRole('button', { name: /subscrib/i });
    await expect(subscription).toHaveAttribute('aria-pressed', 'true');
    await subscription.click();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');

    await expect
      .poll(async () => {
        const event = await readEvent(request);
        return event.presentedBy.isSubscribed;
      })
      .toBe(false);
  });

  test('persists the selected reminder channel', async ({ page, request }) => {
    const reminder = page.getByRole('button', { name: /get ready for the event/i });
    await reminder.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText('SMS', { exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(reminder).toContainText('Reminder: SMS');

    await expect
      .poll(async () => {
        const event = await readEvent(request);
        return event.registration.readiness.reminderChannel;
      })
      .toBe('SMS');
  });

  test('validates and saves a friend invitation', async ({ page, request }) => {
    const email = 'friend@example.org';
    await submitEventForm(page, /invite/i, 'bad-email', email);

    const event = await readEvent(request);
    expect(event.registration.invitedEmails).toEqual([email]);
  });

  test('rejects blank messages and sends a question to the host', async ({ page, request }) => {
    const message = 'Where is the entrance?';
    await submitEventForm(page, /contact the host/i, '   ', message);

    const response = await request.get(`${eventUrl}/contact-host`);
    await expect(response).toBeOK();
    const messages = await response.json();
    expect(messages).toMatchObject([{ message }]);
  });

  test('requires a reason before saving a report', async ({ page, request }) => {
    const reason = 'The location is incorrect.';
    await submitEventForm(page, /report event/i, '   ', reason);

    const response = await request.get(`${eventUrl}/report`);
    await expect(response).toBeOK();
    const reports = await response.json();
    expect(reports).toMatchObject([{ reason }]);
  });

  test('requires confirmation to cancel and allows re-registration', async ({ page, request }) => {
    await page.getByRole('button', { name: /canceling your registration/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const initialEvent = await readEvent(request);
    expect(initialEvent.registration.status).toBe('going');

    await dialog.getByRole('button', { name: /cancel registration/i }).click();
    const restore = page.getByRole('button', { name: /register again/i });
    await expect(restore).toBeVisible();
    const cancelledEvent = await readEvent(request);
    expect(cancelledEvent.registration.status).toBe('cancelled');
    await expect(page.getByText(`${cancelledEvent.going.totalCount} Going`)).toBeVisible();

    await restore.click();
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
    const restoredEvent = await readEvent(request);
    expect(restoredEvent.registration.status).toBe('going');
    await expect(page.getByText(`${initialEvent.going.totalCount} Going`)).toBeVisible();
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits the ${viewport.width}px viewport`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth).toBeLessThanOrEqual(viewport.width);
    });
  }

  test('opens and closes mobile navigation with the keyboard', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menu = page.getByRole('button', { name: /menu/i });
    const discover = page.getByText('Discover', { exact: true }).filter({ visible: true });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(discover).toBeHidden();

    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(discover).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(discover).toBeHidden();
    await expect(menu).toBeFocused();
  });
});

async function resetEvent({ request }: { request: APIRequestContext }) {
  const response = await request.post(`${apiUrl}/api/reset`);
  await expect(response).toBeOK();
}

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  await expect(response).toBeOK();
  return response.json();
}

async function submitEventForm(
  page: Page,
  triggerName: RegExp,
  invalidText: string,
  validText: string,
) {
  await page.getByRole('button', { name: triggerName }).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('textbox');
  const submit = dialog.locator('button[type="submit"]');

  await field.fill(invalidText);
  await submit.click();
  await expect(dialog.getByRole('alert')).toHaveText(/\S/);

  await field.fill(validText);
  await submit.click();
  await expect(dialog).toBeHidden();
}
