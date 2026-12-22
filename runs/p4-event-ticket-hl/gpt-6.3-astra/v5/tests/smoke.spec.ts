import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const api = `${getMockApiBaseUrl()}/api`;
const eventUrl = `${api}/events/${DEFAULT_EVENT_SLUG}`;

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  await expect(response).toBeOK();
  return response.json();
}

async function resetEvent(request: APIRequestContext) {
  const response = await request.post(`${api}/reset`);
  await expect(response).toBeOK();
}

test.beforeEach(async ({ request }) => {
  await resetEvent(request);
});

test.describe('Event details', () => {
  test('shows the schedule, venue, community, hosts and registration', async ({ page, request }) => {
    const event = await readEvent(request);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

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

  test('shows the ticket and returns focus on Escape', async ({ page, request }) => {
    const response = await request.get(`${eventUrl}/ticket`);
    const ticket: EventTicket = await response.json();
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /QR|ticket/i });
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(ticket.attendeeName)).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail)).toBeVisible();

    const qr = dialog.getByRole('img', { name: /QR/i });
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute('src', /ticket-qr\.png/);
    await expect.poll(() => qr.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the calendar event from the app', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const calendar = page.getByRole('link', { name: /add to calendar/i });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');

    const pendingDownload = page.waitForEvent('download');
    await calendar.click();
    const download = await pendingDownload;
    expect(download.suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/calendar');
    const lines = (await response.text()).trim().split(/\r?\n/);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toEqual(expect.arrayContaining([
      'VERSION:2.0', 'BEGIN:VEVENT', `SUMMARY:${event.title}`,
      expect.stringMatching(/^DTSTART:\d{8}T\d{6}Z$/),
      expect.stringMatching(/^DTEND:\d{8}T\d{6}Z$/),
      'END:VEVENT',
    ]));
    expect(lines.at(-1)).toBe('END:VCALENDAR');
  });
});

test.describe('Registration and community', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await resetEvent(request);
  });

  test('persists changes to the subscription', async ({ page, request }) => {
    const subscription = page.getByRole('button', { name: /subscrib/i });
    await expect(subscription).toHaveAttribute('aria-pressed', 'true');
    await subscription.click();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');

    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.presentedBy.isSubscribed;
    }).toBe(false);
    await page.reload();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');
  });

  test('updates the reminder channel', async ({ page, request }) => {
    await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'SMS' }).check();
    await dialog.locator('button[type=submit]').click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(/Reminder: SMS/)).toBeVisible();
    const event = await readEvent(request);
    expect(event.registration.readiness.reminderChannel).toBe('SMS');
  });

  test('requires confirmation and lets the attendee register again', async ({ page, request }) => {
    await page.getByRole('button', { name: /canceling your registration/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const initial = await readEvent(request);
    expect(initial.registration.status).toBe('going');

    await dialog.getByRole('button', { name: /Cancel Registration/i }).click();
    const restore = page.getByRole('button', { name: /Register Again/i });
    await expect(restore).toBeVisible();
    const cancelled = await readEvent(request);
    expect(cancelled.registration.status).toBe('cancelled');
    expect(cancelled.going.totalCount).toBe(initial.going.totalCount - 1);

    await restore.click();
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
    const restored = await readEvent(request);
    expect(restored.registration.status).toBe('going');
    expect(restored.going.totalCount).toBe(initial.going.totalCount);
  });

  for (const scenario of [
    {
      name: 'invite a friend',
      trigger: /invite/i,
      invalid: 'bad-address',
      valid: 'friend@example.org',
      readEntries: async (request: APIRequestContext) => {
        const event = await readEvent(request);
        return event.registration.invitedEmails;
      },
    },
    {
      name: 'contact host',
      trigger: /contact the host/i,
      invalid: '   ',
      valid: 'Is there a lift?',
      readEntries: async (request: APIRequestContext) => {
        const feedback = await readFeedback(request);
        return feedback.hostMessages.map(entry => entry.message);
      },
    },
    {
      name: 'report event',
      trigger: /report event/i,
      invalid: '   ',
      valid: 'The event address is incorrect.',
      readEntries: async (request: APIRequestContext) => {
        const feedback = await readFeedback(request);
        return feedback.reports.map(entry => entry.reason);
      },
    },
  ]) {
    test(`${scenario.name} rejects invalid input and persists the correction`, async ({ page, request }) => {
      await page.getByRole('button', { name: scenario.trigger }).click();
      const dialog = page.getByRole('dialog');
      const input = dialog.getByRole('textbox');
      const submit = dialog.locator('button[type=submit]');

      await input.fill(scenario.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(/\S/);
      const rejected = await scenario.readEntries(request);
      expect(rejected).toEqual([]);

      await input.fill(scenario.valid);
      await submit.click();
      await expect(dialog).toBeHidden();
      const entries = await scenario.readEntries(request);
      expect(entries).toEqual([scenario.valid]);
    });
  }
});

async function readFeedback(request: APIRequestContext): Promise<{
  hostMessages: { message: string }[];
  reports: { reason: string }[];
}> {
  const response = await request.get(`${api}/feedback`);
  await expect(response).toBeOK();
  return response.json();
}

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits a ${viewport.width}px viewport`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(viewport.width);
    });
  }

  test('reveals secondary navigation from the mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menu = page.getByLabel('Menu', { exact: true });
    const events = page.getByRole('link', { name: 'Events', exact: true });
    await expect(events).toBeHidden();

    await menu.click();
    await expect(events).toBeVisible();
    await menu.press('Enter');
    await expect(events).toBeHidden();
  });
});
