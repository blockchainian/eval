import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const api = getMockApiBaseUrl();
const eventUrl = `${api}/api/events/${DEFAULT_EVENT_SLUG}`;

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  expect(response.ok()).toBe(true);
  return response.json();
}

async function resetStore(request: APIRequestContext) {
  const response = await request.post(`${api}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ request }) => {
  await resetStore(request);
});

test.describe('Event details', () => {
  test('shows the current event and registration', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByText(event.venue.name)).toBeVisible();
    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
    await expect(page.getByText(event.presentedBy.name)).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(/You['’]re In/i)).toBeVisible();
    await expect(page.getByText(event.registration.attendeeEmail)).toBeVisible();
  });

  test('opens the attendee pass and dismisses it with Escape', async ({ page, request }) => {
    const response = await request.get(`${eventUrl}/ticket`);
    const ticket: EventTicket = await response.json();
    await page.goto('/');
    await page.getByRole('button', { name: /QR|ticket/i }).click();

    const pass = page.getByRole('dialog');
    const qr = pass.getByRole('img', { name: /QR/i });
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const imageSource = await qr.getAttribute('src');
    expect(decodeURIComponent(imageSource ?? '')).toContain(ticket.qrCodeImageUrl);
    await expect(pass).toContainText(ticket.attendeeName);
    await expect(pass).toContainText(ticket.attendeeEmail);
    await page.keyboard.press('Escape');
    await expect(pass).toBeHidden();
  });

  test('downloads the event as an iCalendar attachment', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const downloading = page.waitForEvent('download');
    await calendar.click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    const calendarText = await response.text();
    expect(calendarText).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0/);
    expect(calendarText).toContain('BEGIN:VEVENT');
    expect(calendarText).toContain(`SUMMARY:${event.title}`);
    expect(calendarText.trimEnd()).toMatch(/END:VEVENT\r\nEND:VCALENDAR$/);
  });
});

async function submitForm(page: Page, trigger: RegExp, invalid: string, valid: string) {
  await page.getByRole('button', { name: trigger }).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('textbox');
  const submit = dialog.locator('button[type="submit"]');

  await field.fill(invalid);
  await submit.click();
  await expect(dialog.getByRole('alert')).toHaveText(/\S/);

  await field.fill(valid);
  await submit.click();
  await expect(dialog).toBeHidden();
}

test.describe('Event actions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await resetStore(request);
  });

  test('changes community subscription', async ({ page, request }) => {
    const toggle = page.getByRole('button', { name: /subscrib/i });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.presentedBy.isSubscribed;
    }).toBe(false);
  });

  test('changes the reminder channel', async ({ page, request }) => {
    const readiness = page.getByRole('button', { name: /Get Ready for the Event/i });
    await readiness.click();
    await page.getByRole('dialog').getByText('SMS', { exact: true }).click();
    await expect(readiness).toContainText('SMS');
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.registration.readiness.reminderChannel;
    }).toBe('SMS');
  });

  test('invites only valid emails', async ({ page, request }) => {
    const email = 'friend@example.org';
    await submitForm(page, /invite a friend/i, 'invalid', email);
    const event = await readEvent(request);
    expect(event.registration.invitedEmails).toEqual([email]);
  });

  // These write-only endpoints assign sequential IDs starting at one after reset.
  test('sends only nonblank messages to the host', async ({ page, request }) => {
    await submitForm(page, /contact the host/i, '   ', 'Is there bike parking?');
    const followUp = await request.post(`${eventUrl}/contact-host`, {
      data: { message: 'Can I bring a guest?' },
    });
    const receipt = await followUp.json();
    expect(receipt.entry.id).toBe('msg_2');
  });

  test('reports an event only with a reason', async ({ page, request }) => {
    await submitForm(page, /report event/i, '   ', 'The venue has changed.');
    const followUp = await request.post(`${eventUrl}/report`, {
      data: { reason: 'Duplicate listing' },
    });
    const receipt = await followUp.json();
    expect(receipt.entry.id).toBe('rpt_2');
  });

  test('requires confirmation to cancel and allows re-registration', async ({ page, request }) => {
    await page.getByRole('button', { name: /canceling your registration/i }).click();
    const confirmation = page.getByRole('dialog');
    await expect(confirmation).toBeVisible();
    const initial = await readEvent(request);
    expect(initial.registration.status).toBe('going');

    await confirmation.getByRole('button', { name: /cancel registration/i }).click();
    const restore = page.getByRole('button', { name: /register again/i });
    await expect(restore).toBeVisible();
    const cancelled = await readEvent(request);
    expect(cancelled.registration.status).toBe('cancelled');
    expect(cancelled.going.totalCount).toBe(initial.going.totalCount - 1);

    await restore.click();
    await expect(page.getByText(/You['’]re In/i)).toBeVisible();
    const restored = await readEvent(request);
    expect(restored.registration.status).toBe('going');
    expect(restored.going.totalCount).toBe(initial.going.totalCount);
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits ${viewport.width} × ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(viewport.width);
    });
  }

  test('reveals secondary navigation from a mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Open menu', includeHidden: true });
    const discover = page.getByText('Discover', { exact: true }).filter({ visible: true });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(discover).toHaveCount(0);
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(discover).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
  });
});
