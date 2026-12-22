import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';
import type { EventDetail, EventTicket } from '@/types/event';

const mockApi = getMockApiBaseUrl();
const eventEndpoint = `${mockApi}/api/events/${DEFAULT_EVENT_SLUG}`;

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventEndpoint);
  expect(response.ok()).toBe(true);
  return response.json();
}

async function resetEvent(request: APIRequestContext) {
  const response = await request.post(`${mockApi}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event detail', () => {
  test('renders the event, registration, community, hosts, and attendee count', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(event.venue.name) })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(event.presentedBy.name) })).toBeVisible();

    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
  });

  test('opens the QR pass and returns focus to its trigger on Escape', async ({ page, request }) => {
    const response = await request.get(`${eventEndpoint}/ticket`);
    const ticket: EventTicket = await response.json();
    await page.goto('/');

    const trigger = page.getByRole('button', { name: 'Show Ticket QR Code' });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Ticket QR Code' });
    await expect(dialog.getByRole('heading', { name: ticket.eventTitle })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeName)).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail)).toBeVisible();
    const qr = dialog.getByRole('img', { name: 'Ticket QR Code' });
    await expect(qr).toHaveAttribute('src', ticket.qrCodeImageUrl);
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads a valid iCalendar file from the calendar route', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    const downloadStarted = page.waitForEvent('download');
    const calendarResponse = page.waitForResponse((response) =>
      new URL(response.url()).pathname === '/api/calendar' && response.request().method() === 'GET');
    await page.getByRole('link', { name: 'Add to Calendar' }).click();
    const [download, response] = await Promise.all([downloadStarted, calendarResponse]);

    expect(new URL(download.url()).pathname).toBe('/api/calendar');
    expect(download.suggestedFilename()).toMatch(/\.ics$/);
    expect(response.headers()['content-type']).toContain('text/calendar');
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const calendar = Buffer.concat(chunks).toString('utf8');
    expect(calendar).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
    expect(calendar).toContain(`SUMMARY:${event.title}\r\n`);
    expect(calendar).toContain('END:VEVENT\r\nEND:VCALENDAR\r\n');
  });
});

test.describe('Event mutations', () => {
  test.beforeEach(async ({ page, request }) => {
    await resetEvent(request);
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await resetEvent(request);
  });

  test('persists a community subscription change', async ({ page, request }) => {
    const toggle = page.getByRole('button', { name: 'Subscribe to community' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toBeEnabled();

    const event = await readEvent(request);
    expect(event.presentedBy.isSubscribed).toBe(false);
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('persists the selected reminder channel', async ({ page, request }) => {
    const readiness = page.getByRole('button', { name: /Get Ready for the Event/ });
    await readiness.click();
    const reminder = page.getByRole('dialog');
    await expect(reminder.getByRole('radio', { name: 'Email' })).toBeChecked();
    await reminder.getByText('SMS', { exact: true }).click();
    await reminder.getByRole('button', { name: 'Save Reminder' }).click();
    await expect(reminder).toBeHidden();
    await expect(readiness).toContainText('Reminder: SMS');

    const event = await readEvent(request);
    expect(event.registration.readiness.reminderChannel).toBe('SMS');
  });

  test('validates an invitation and persists a valid email', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const invite = page.getByRole('dialog', { name: 'Invite a Friend' });
    const email = invite.getByRole('textbox', { name: 'Friend’s email' });
    await email.fill('invalid');
    await invite.getByRole('button', { name: 'Send Invite' }).click();
    await expect(invite.getByRole('alert')).toHaveText('Please provide a valid email address.');
    const unchanged = await readEvent(request);
    expect(unchanged.registration.invitedEmails).toEqual([]);

    const friendEmail = 'friend@example.com';
    await email.fill(friendEmail);
    await invite.getByRole('button', { name: 'Send Invite' }).click();
    await expect(invite.getByRole('status')).toHaveText('Invitation sent.');
    const event = await readEvent(request);
    expect(event.registration.invitedEmails).toEqual([friendEmail]);
  });

  test('validates and stores a host message', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Contact the Host' }).click();
    const contact = page.getByRole('dialog', { name: 'Contact the Host' });
    const send = contact.getByRole('button', { name: 'Send Message' });
    await send.click();
    await expect(contact.getByRole('alert')).toHaveText('Message cannot be empty.');

    await contact.getByRole('textbox', { name: 'Message' }).fill('Where should I check in?');
    await send.click();
    await expect(contact.getByRole('status')).toHaveText('Message sent.');

    // The API allocates IDs from the number of stored messages.
    const nextMessage = await request.post(`${eventEndpoint}/contact-host`, { data: { message: 'Thanks!' } });
    const receipt = await nextMessage.json();
    expect(nextMessage.status()).toBe(201);
    expect(receipt.entry.id).toBe('msg_2');
  });

  test('validates and stores a report', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Report Event' }).click();
    const report = page.getByRole('dialog', { name: 'Report Event' });
    const submit = report.getByRole('button', { name: 'Submit Report' });
    await submit.click();
    await expect(report.getByRole('alert')).toHaveText('Reason cannot be empty.');

    await report.getByRole('textbox', { name: 'Reason' }).fill('The listed venue seems incorrect.');
    await submit.click();
    await expect(report.getByRole('status')).toHaveText('Report submitted.');

    // The API allocates IDs from the number of stored reports.
    const nextReport = await request.post(`${eventEndpoint}/report`, { data: { reason: 'The venue address needs checking.' } });
    const receipt = await nextReport.json();
    expect(nextReport.status()).toBe(201);
    expect(receipt.entry.id).toBe('rpt_2');
  });

  test('confirms cancellation before allowing registration again', async ({ page, request }) => {
    const initialEvent = await readEvent(request);
    await page.getByRole('button', { name: 'canceling your registration' }).click();
    const confirmation = page.getByRole('dialog', { name: 'Cancel Registration?' });
    await expect(confirmation).toBeVisible();
    const unconfirmedEvent = await readEvent(request);
    expect(unconfirmedEvent.registration.status).toBe('going');

    await confirmation.getByRole('button', { name: 'Cancel Registration', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
    const cancelledEvent = await readEvent(request);
    expect(cancelledEvent.registration.status).toBe('cancelled');
    expect(cancelledEvent.going.totalCount).toBe(initialEvent.going.totalCount - 1);

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show Ticket QR Code' })).toBeVisible();
    const restoredEvent = await readEvent(request);
    expect(restoredEvent.registration.status).toBe('going');
    expect(restoredEvent.going.totalCount).toBe(initialEvent.going.totalCount);
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits ${viewport.width}×${viewport.height} without overflow or layout shifts`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        const shifts: number[] = [];
        Object.assign(window, { eventLayoutShifts: shifts });
        new PerformanceObserver((entries) => {
          for (const entry of entries.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!shift.hadRecentInput) {
              shifts.push(shift.value);
            }
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto('/');
      await page.getByRole('img', { name: / cover$/ }).evaluate((image: HTMLImageElement) => image.decode());
      const layout = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        const { eventLayoutShifts } = window as Window & { eventLayoutShifts?: number[] };
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          shiftTotal: eventLayoutShifts?.reduce((total, shift) => total + shift, 0),
        };
      });
      expect(layout.overflow).toBe(0);
      expect(layout.shiftTotal).toBeLessThanOrEqual(0.05);
    });
  }

  test('reveals mobile navigation from an accessible disclosure button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menu = page.getByRole('button', { name: 'Menu' });
    const navigation = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(navigation).toBeHidden();
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(navigation.getByRole('link', { name: 'Calendars' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(navigation).toBeHidden();
  });
});
