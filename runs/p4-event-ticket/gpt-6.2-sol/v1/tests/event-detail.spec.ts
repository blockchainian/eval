import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const mockApiUrl = getMockApiBaseUrl();
const eventUrl = `${mockApiUrl}/api/events/${DEFAULT_EVENT_SLUG}`;

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  await expect(response).toBeOK();
  return response.json();
}

async function readTicket(request: APIRequestContext): Promise<EventTicket> {
  const response = await request.get(`${eventUrl}/ticket`);
  await expect(response).toBeOK();
  return response.json();
}

async function resetMockApi(request: APIRequestContext) {
  const response = await request.post(`${mockApiUrl}/api/reset`);
  await expect(response).toBeOK();
}

test.describe('Event detail', () => {
  test('renders the event and its current registration from the API', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(page.getByText(event.venue.name, { exact: true })).toBeVisible();
    await expect(page.getByText(`${event.going.totalCount} Going`, { exact: true })).toBeVisible();
    await expect(page.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    await expect(page.getByText(event.presentedBy.description, { exact: true })).toBeVisible();

    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
    await expect(page.getByText(event.registration.confirmationMessage)).toBeVisible();
  });

  test('opens the ticket pass and returns focus when Escape closes it', async ({ page, request }) => {
    const ticket = await readTicket(request);
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /qr|ticket/i });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Ticket QR Code' });
    const qrCode = dialog.getByRole('img', { name: /ticket qr code/i });
    await expect(dialog).toBeVisible();
    await expect(qrCode).toBeVisible();
    await expect.poll(() => qrCode.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect(dialog.getByRole('heading', { name: ticket.eventTitle })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads a calendar attachment from the event calendar route', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      calendarLink.click(),
    ]);
    expect(new URL(download.url()).pathname).toBe('/api/calendar');
    expect(download.suggestedFilename()).toMatch(/\.ics$/);
    expect(await download.failure()).toBeNull();

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['content-disposition']).toMatch(/attachment;.*\.ics/);

    const calendarLines = (await response.text()).trimEnd().split(/\r?\n/);
    expect(calendarLines[0]).toBe('BEGIN:VCALENDAR');
    expect(calendarLines.at(-1)).toBe('END:VCALENDAR');
    expect(calendarLines).toEqual(expect.arrayContaining([
      'VERSION:2.0',
      'BEGIN:VEVENT',
      `SUMMARY:${event.title}`,
      'END:VEVENT',
    ]));
    expect(calendarLines.some((line) => /^DTSTART:\d{8}T\d{6}Z$/.test(line))).toBe(true);
  });
});

test.describe('Event mutations', () => {
  test.beforeEach(async ({ page, request }) => {
    await resetMockApi(request);
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test('toggles and persists the community subscription', async ({ page, request }) => {
    const subscribed = page.getByRole('button', { name: 'Subscribed', exact: true });
    await expect(subscribed).toHaveAttribute('aria-pressed', 'true');
    await subscribed.click();

    const subscribe = page.getByRole('button', { name: 'Subscribe', exact: true });
    await expect(subscribe).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.presentedBy.isSubscribed;
    }).toBe(false);
  });

  test('changes the reminder channel through the readiness dialog', async ({ page, request }) => {
    await page.getByRole('button', { name: /get ready for the event/i }).click();

    const dialog = page.getByRole('dialog', { name: /reminder/i });
    await expect(dialog.getByRole('radio', { name: 'Email' })).toBeChecked();
    await expect(dialog.getByRole('radio', { name: 'None' })).toBeVisible();
    await dialog.getByRole('radio', { name: 'SMS' }).check();
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(dialog).toBeHidden();
    const event = await readEvent(request);
    expect(event.registration.readiness.reminderChannel).toBe('SMS');
    await expect(page.getByText(event.registration.readiness.summary, { exact: true })).toBeVisible();
  });

  test('validates the invite email and records a corrected invitation', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();

    const dialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const email = dialog.getByRole('textbox', { name: 'Email' });
    const send = dialog.getByRole('button', { name: 'Send Invite' });
    await email.fill('invalid');
    await send.click();
    await expect(dialog.getByRole('alert')).toContainText(/valid email/i);

    const invitedEmail = 'ruby-friend@example.com';
    await email.fill(invitedEmail);
    await send.click();
    await expect(dialog.getByRole('status')).toHaveText('Invitation sent.');

    const event = await readEvent(request);
    expect(event.registration.invitedEmails).toEqual([invitedEmail]);
  });

  test('rejects an empty host message and records a corrected message', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Contact the Host' }).click();

    const dialog = page.getByRole('dialog', { name: 'Contact the Host' });
    const send = dialog.getByRole('button', { name: 'Send Message' });
    await send.click();
    await expect(dialog.getByRole('alert')).toContainText(/message/i);

    await dialog.getByRole('textbox', { name: 'Message' }).fill('Is the venue wheelchair accessible?');
    await send.click();
    await expect(dialog.getByRole('status')).toHaveText('Message sent.');

    // The API exposes the stored message sequence through its created entry IDs.
    const response = await request.post(`${eventUrl}/contact-host`, {
      data: { message: 'Check the stored message sequence.' },
    });
    expect(response.status()).toBe(201);
    const result = await response.json();
    expect(result.entry.id).toBe('msg_2');
  });

  test('rejects an empty report and records a corrected report', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Report Event' }).click();

    const dialog = page.getByRole('dialog', { name: 'Report Event' });
    const submit = dialog.getByRole('button', { name: 'Submit Report' });
    await submit.click();
    await expect(dialog.getByRole('alert')).toContainText(/reason/i);

    await dialog.getByRole('textbox', { name: 'Reason' }).fill('The listed start time is incorrect.');
    await submit.click();
    await expect(dialog.getByRole('status')).toHaveText('Report submitted.');

    const response = await request.post(`${eventUrl}/report`, {
      data: { reason: 'Check the stored report sequence.' },
    });
    expect(response.status()).toBe(201);
    const result = await response.json();
    expect(result.entry.id).toBe('rpt_2');
  });

  test('confirms cancellation and allows the attendee to register again', async ({ page, request }) => {
    const originalEvent = await readEvent(request);
    await page.getByRole('button', { name: /canceling your registration/i }).click();

    const dialog = page.getByRole('dialog', { name: 'Cancel Registration' });
    await expect(dialog).toBeVisible();
    const eventBeforeConfirmation = await readEvent(request);
    expect(eventBeforeConfirmation.registration.status).toBe('going');
    await dialog.getByRole('button', { name: 'Cancel Registration' }).click();

    const registerAgain = page.getByRole('button', { name: 'Register Again' });
    await expect(registerAgain).toBeVisible();
    await expect(page.getByRole('button', { name: /qr|ticket/i })).toBeHidden();
    const cancelledEvent = await readEvent(request);
    const cancelledTicket = await readTicket(request);
    expect(cancelledEvent.registration.status).toBe('cancelled');
    expect(cancelledEvent.going.totalCount).toBe(originalEvent.going.totalCount - 1);
    expect(cancelledTicket.status).toBe('cancelled');

    await registerAgain.click();
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
    const restoredEvent = await readEvent(request);
    const restoredTicket = await readTicket(request);
    expect(restoredEvent.registration.status).toBe('going');
    expect(restoredEvent.going.totalCount).toBe(originalEvent.going.totalCount);
    expect(restoredTicket.status).toBe('valid');
  });
});

test.describe('Responsive event layout', () => {
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const { name, width, height } of viewports) {
    test(`fits the ${name} viewport without horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');

      const overflowing = await page.evaluate(() => (
        Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) >
        document.documentElement.clientWidth
      ));
      expect(overflowing).toBe(false);
    });
  }

  test('opens collapsed navigation on mobile using the keyboard', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    const calendars = page.getByRole('link', { name: 'Calendars', exact: true });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(calendars).toBeHidden();

    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(calendars).toBeVisible();
  });
});
