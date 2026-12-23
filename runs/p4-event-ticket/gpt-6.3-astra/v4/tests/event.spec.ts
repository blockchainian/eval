import { expect, test, type APIRequestContext } from '@playwright/test';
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

test.beforeEach(async ({ request }) => {
  await resetEvent(request);
});

test.describe('Event details', () => {
  test('shows the schedule, venue, community and registration', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
  });

  test('opens the ticket and dismisses it with Escape', async ({ page, request }) => {
    const response = await request.get(`${eventUrl}/ticket`);
    const ticket: EventTicket = await response.json();
    await page.goto('/');
    await page.getByRole('button', { name: /QR|ticket/i }).click();

    const dialog = page.getByRole('dialog');
    const qr = dialog.getByRole('img');
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute('src', ticket.qrCodeImageUrl);
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(dialog.getByText(ticket.attendeeName)).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('links to the calendar attachment for this event', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Add to Calendar' })).toHaveAttribute('href', '/api/calendar');

    const calendar = await request.get('/api/calendar');
    await expect(calendar).toBeOK();
    expect(calendar.headers()['content-type']).toContain('text/calendar');
    expect(calendar.headers()['content-disposition']).toMatch(/attachment;.*\.ics/);

    const event = await readEvent(request);
    const contents = await calendar.text();
    expect(contents).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0/);
    expect(contents).toContain(`SUMMARY:${event.title}`);
    expect(contents.trimEnd()).toMatch(/END:VEVENT\r\nEND:VCALENDAR$/);
  });
});

test.describe('Registration and community', () => {
  test.afterEach(async ({ request }) => {
    await resetEvent(request);
  });

  test('persists the subscription toggle', async ({ page, request }) => {
    const { presentedBy } = await readEvent(request);
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /subscribe/i });
    await expect(toggle).toHaveAttribute('aria-pressed', String(presentedBy.isSubscribed));

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', String(!presentedBy.isSubscribed));
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.presentedBy.isSubscribed;
    }).toBe(!presentedBy.isSubscribed);
  });

  test('updates the reminder summary', async ({ page, request }) => {
    const { registration } = await readEvent(request);
    await page.goto('/');
    const readiness = page.getByRole('button', { name: new RegExp(registration.readiness.title) });
    await readiness.click();
    await page.getByLabel('Reminder channel').selectOption('SMS');
    await page.getByRole('button', { name: /save/i }).click();

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(readiness).toContainText('SMS');
    const updated = await readEvent(request);
    expect(updated.registration.readiness.reminderChannel).toBe('SMS');
  });

  test('confirms cancellation and restores attendance', async ({ page, request }) => {
    const { going } = await readEvent(request);
    await page.goto('/');
    await page.getByText(/canceling your registration/i).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const original = await readEvent(request);
    expect(original.registration.status).toBe('going');

    await dialog.getByRole('button', { name: /cancel registration/i }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByText(`${going.totalCount - 1} Going`)).toBeVisible();
    const cancelled = await readEvent(request);
    expect(cancelled.registration.status).toBe('cancelled');

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText(`${going.totalCount} Going`)).toBeVisible();
    const restored = await readEvent(request);
    expect(restored.registration.status).toBe('going');
  });

  test('rejects an invalid email and records a corrected invitation', async ({ page, request }) => {
    await page.goto('/');
    await page.getByText('Invite a Friend', { exact: true }).click();
    const dialog = page.getByRole('dialog');
    const email = dialog.getByRole('textbox');
    const submit = dialog.getByRole('button', { name: 'Send Invite' });
    await email.fill('invalid');
    await submit.click();
    await expect(dialog.getByRole('alert')).toContainText(/email/i);

    const address = 'friend@example.com';
    await email.fill(address);
    await submit.click();
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.registration.invitedEmails;
    }).toContain(address);
  });

  for (const flow of [
    { trigger: 'Contact the Host', submit: 'Send Message', field: 'message', path: 'contact-host', nextId: 'msg_2', text: 'Is the venue accessible?' },
    { trigger: 'Report Event', submit: 'Submit Report', field: 'reason', path: 'report', nextId: 'rpt_2', text: 'Duplicate event listing' },
  ]) {
    test(`${flow.trigger} rejects blank input and records one entry`, async ({ page, request }) => {
      await page.goto('/');
      await page.getByText(flow.trigger, { exact: true }).click();
      const dialog = page.getByRole('dialog');
      const field = dialog.getByRole('textbox');
      const submit = dialog.getByRole('button', { name: flow.submit });
      await field.fill('   ');
      await submit.click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await field.fill(flow.text);
      await submit.click();
      await expect(page.getByRole('status').filter({ hasText: /sent|submitted/i })).toBeVisible();

      // The API exposes no listing. Its next sequential ID reflects persisted entries.
      const followUp = await request.post(`${eventUrl}/${flow.path}`, {
        data: { [flow.field]: 'Additional details' },
      });
      await expect(followUp).toBeOK();
      const { entry } = await followUp.json();
      expect(entry.id).toBe(flow.nextId);
    });
  }
});

test.describe('Responsive layout', () => {
  test('keeps the registration card above the desktop fold', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const card = page.locator('section').filter({ has: page.getByRole('heading', { name: "You're In" }) });
    await expect(card).toBeInViewport({ ratio: 1 });
  });

  for (const viewport of [{ width: 1440, height: 900 }, { width: 834, height: 1194 }, { width: 600, height: 900 }, { width: 390, height: 844 }]) {
    test(`fits within ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(viewport.width);
    });
  }

  test('reveals secondary navigation through the mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const discover = page.getByText('Discover', { exact: true }).filter({ visible: true });
    await expect(discover).toBeHidden();
    await page.getByRole('button', { name: /menu/i }).click();
    await expect(discover).toBeVisible();
    await expect(page.getByText('Calendars', { exact: true }).filter({ visible: true })).toBeVisible();
  });
});
