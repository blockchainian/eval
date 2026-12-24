import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const api = getMockApiBaseUrl();
const eventUrl = `${api}/api/events/${DEFAULT_EVENT_SLUG}`;

async function resetEvent(request: APIRequestContext) {
  const response = await request.post(`${api}/api/reset`);
  await expect(response).toBeOK();
}

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  await expect(response).toBeOK();
  return response.json();
}

async function correctAndSubmit(page: Page, invalidInput: string, validInput: string) {
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('textbox');
  const submit = dialog.getByRole('button', { name: /send|submit/i });
  await field.fill(invalidInput);
  await submit.click();
  await expect(dialog.getByRole('alert')).toHaveText(/\S/);

  await field.fill(validInput);
  await submit.click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ request }) => {
  await resetEvent(request);
});

test.describe('Event details', () => {
  test('renders the registered event from the API', async ({ page, request }) => {
    const event = await readEvent(request);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByText(event.presentedBy.name)).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
    await expect(page.getByRole('heading', { name: /You['’]re In/ })).toBeVisible();
    await expect(page.getByText(event.registration.attendeeEmail)).toBeVisible();
  });

  test('loads the ticket QR image and dismisses it with Escape', async ({ page, request }) => {
    const response = await request.get(`${eventUrl}/ticket`);
    await expect(response).toBeOK();
    const ticket: EventTicket = await response.json();
    await page.goto('/');

    await page.getByRole('button', { name: /QR|ticket/i }).click();
    const dialog = page.getByRole('dialog');
    const qr = dialog.getByRole('img', { name: /QR/i });
    await expect(qr).toBeVisible();
    await expect(qr).not.toHaveJSProperty('naturalWidth', 0);
    const source = await qr.getAttribute('src');
    expect(decodeURIComponent(source ?? '')).toContain(ticket.qrCodeImageUrl);
    await expect(dialog.getByText(ticket.eventTitle)).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeName)).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('links to an iCalendar attachment for this event', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['content-disposition']).toMatch(/attachment;.*\.ics/i);
    const contents = await response.text();
    expect(contents).toMatch(/^BEGIN:VCALENDAR\r?\nVERSION:2\.0/);
    expect(contents).toContain('BEGIN:VEVENT');
    expect(contents).toContain(`SUMMARY:${event.title}`);
    expect(contents.trim()).toMatch(/END:VEVENT\r?\nEND:VCALENDAR$/);
  });
});

test.describe('Event updates', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await resetEvent(request);
  });

  test('persists the community subscription toggle', async ({ page, request }) => {
    const subscription = page.getByRole('button', { name: /subscribe/i });
    await expect(subscription).toHaveAttribute('aria-pressed', 'true');
    await subscription.click();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.presentedBy.isSubscribed;
    }).toBe(false);
  });

  test('updates the reminder summary and channel', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.getByText(event.registration.readiness.title).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText('SMS', { exact: true }).click();
    await dialog.getByRole('button', { name: /save/i }).click();
    await expect(dialog).toBeHidden();

    const updated = await readEvent(request);
    expect(updated.registration.readiness.reminderChannel).toBe('SMS');
    await expect(page.getByText(updated.registration.readiness.summary)).toBeVisible();
  });

  test('rejects an invalid address before inviting a friend', async ({ page, request }) => {
    const address = 'friend@example.com';
    await page.getByText('Invite a Friend', { exact: true }).click();
    await correctAndSubmit(page, 'invalid-address', address);

    const event = await readEvent(request);
    expect(event.registration.invitedEmails).toEqual([address]);
  });

  test('rejects a blank message before contacting the host', async ({ page, request }) => {
    const message = 'Which floor is the meetup on?';
    await page.getByText('Contact the Host', { exact: true }).click();
    await correctAndSubmit(page, '   ', message);

    const response = await request.get(`${eventUrl}/contact-host`);
    await expect(response).toBeOK();
    const messages = await response.json();
    expect(messages).toMatchObject([{ message }]);
  });

  test('requires a reason before reporting an event', async ({ page, request }) => {
    const reason = 'The venue address is incorrect.';
    await page.getByText('Report Event', { exact: true }).click();
    await correctAndSubmit(page, '   ', reason);

    const response = await request.get(`${eventUrl}/report`);
    await expect(response).toBeOK();
    const reports = await response.json();
    expect(reports).toMatchObject([{ reason }]);
  });

  test('confirms cancellation and restores registration and attendance', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.getByText('canceling your registration').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const beforeConfirmation = await readEvent(request);
    expect(beforeConfirmation.registration.status).toBe('going');

    await dialog.getByRole('button', { name: /cancel registration/i }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    const cancelled = await readEvent(request);
    expect(cancelled.registration.status).toBe('cancelled');
    await expect(page.getByText(`${event.going.totalCount - 1} Going`)).toBeVisible();

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: /You['’]re In/ })).toBeVisible();
    const restored = await readEvent(request);
    expect(restored.registration.status).toBe('going');
    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits the viewport at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(viewport.width);
    });
  }

  test('exposes secondary navigation through the mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const calendars = page.getByRole('link', { name: 'Calendars' });
    await expect(calendars).toBeHidden();

    const menu = page.getByRole('button', { name: /menu/i });
    await menu.press('Enter');
    await expect(calendars).toBeVisible();
    await expect(page.getByRole('link', { name: 'Discover' })).toBeVisible();
  });
});
