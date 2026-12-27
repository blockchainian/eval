import { expect, test, type APIRequestContext } from '@playwright/test';
import type { MockStoreState } from '../mock-api/fixture';

async function readEventState(request: APIRequestContext): Promise<MockStoreState> {
  const response = await request.get('/api/state');
  await expect(response).toBeOK();
  return response.json();
}

async function resetEventState(request: APIRequestContext) {
  const response = await request.post('/api/reset');
  await expect(response).toBeOK();
}

test.beforeEach(async ({ page, request }) => {
  await resetEventState(request);
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
});

test.describe('Event details', () => {
  test('shows the event and current registration', async ({ page, request }) => {
    const { event } = await readEventState(request);
    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByText(event.venue.name)).toBeVisible();
    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
    await expect(page.getByText(event.presentedBy.name)).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
  });

  test('opens the attendee pass and dismisses it with Escape', async ({ page, request }) => {
    const { ticket } = await readEventState(request);
    const trigger = page.getByRole('button', { name: /ticket QR/i });
    await trigger.click();

    const pass = page.getByRole('dialog');
    const qrImage = pass.getByRole('img', { name: /QR/i });
    await expect(qrImage).toBeVisible();
    await expect.poll(() => qrImage.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const imageSource = await qrImage.getAttribute('src');
    expect(decodeURIComponent(imageSource ?? '')).toContain(ticket.qrCodeImageUrl);
    await expect(pass.getByText(ticket.attendeeName)).toBeVisible();
    await expect(pass.getByText(ticket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(pass).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the event as an iCalendar file', async ({ page, request }) => {
    const { event } = await readEventState(request);
    const calendarLink = page.getByRole('link', { name: /add to calendar/i });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');
    const downloadPromise = page.waitForEvent('download');
    await calendarLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/calendar');
    const calendar = await response.text();
    expect(calendar.split('\r\n')).toEqual(expect.arrayContaining([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      `SUMMARY:${event.title}`,
      expect.stringMatching(/^DTSTART:\d{8}T\d{6}Z$/),
      expect.stringMatching(/^DTEND:\d{8}T\d{6}Z$/),
      'END:VEVENT',
      'END:VCALENDAR',
    ]));
  });
});

test.describe('Event actions', () => {
  test.afterEach(async ({ request }) => {
    await resetEventState(request);
  });

  test('updates the community subscription', async ({ page, request }) => {
    const subscription = page.getByRole('button', { name: /subscribe/i });
    await expect(subscription).toHaveAttribute('aria-pressed', 'true');
    await subscription.click();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');

    await expect.poll(async () => {
      const { event } = await readEventState(request);
      return event.presentedBy.isSubscribed;
    }).toBe(false);
  });

  test('changes the reminder channel', async ({ page, request }) => {
    const { event } = await readEventState(request);
    const readiness = page.getByRole('button', { name: new RegExp(event.registration.readiness.title) });
    await readiness.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('radio', { name: 'Email' })).toBeChecked();
    await expect(dialog.getByRole('radio', { name: 'None' })).toBeVisible();
    await dialog.getByRole('radio', { name: 'SMS' }).check();
    await dialog.getByRole('button', { name: /save/i }).click();
    await expect(dialog).toBeHidden();

    const updated = await readEventState(request);
    expect(updated.event.registration.readiness.reminderChannel).toBe('SMS');
    await readiness.click();
    await expect(dialog.getByRole('radio', { name: 'SMS' })).toBeChecked();
  });

  for (const form of [
    {
      trigger: /invite a friend/i,
      field: 'Email',
      submit: 'Send Invite',
      invalidInput: 'bad-address',
      validInput: 'friend@example.com',
      readEntries: (state: MockStoreState) => state.event.registration.invitedEmails,
    },
    {
      trigger: /contact the host/i,
      field: 'Message',
      submit: 'Send Message',
      invalidInput: '   ',
      validInput: 'Is there a waitlist?',
      readEntries: (state: MockStoreState) => state.hostMessages.map(entry => entry.message),
    },
    {
      trigger: /report event/i,
      field: 'Reason',
      submit: 'Submit Report',
      invalidInput: '   ',
      validInput: 'The event address is incorrect.',
      readEntries: (state: MockStoreState) => state.reports.map(entry => entry.reason),
    },
  ]) {
    test(`${form.submit} validates input and persists only the valid submission`, async ({ page, request }) => {
      await page.getByRole('button', { name: form.trigger }).click();
      const dialog = page.getByRole('dialog');
      const field = dialog.getByRole('textbox', { name: new RegExp(form.field, 'i') });
      const submit = dialog.getByRole('button', { name: form.submit });
      await field.fill(form.invalidInput);
      await submit.click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await field.fill(form.validInput);
      await submit.click();
      await expect(dialog).toBeHidden();
      const updated = await readEventState(request);
      expect(form.readEntries(updated)).toEqual([form.validInput]);
    });
  }

  test('requires confirmation to cancel and allows registration again', async ({ page, request }) => {
    await page.getByRole('button', { name: /canceling your registration/i }).click();
    const confirmation = page.getByRole('dialog');
    await expect(confirmation).toBeVisible();
    const initial = await readEventState(request);
    expect(initial.event.registration.status).toBe('going');

    await confirmation.getByRole('button', { name: /cancel registration/i }).click();
    const restore = page.getByRole('button', { name: /register again/i });
    await expect(restore).toBeVisible();
    const cancelled = await readEventState(request);
    expect(cancelled.event.registration.status).toBe('cancelled');
    expect(cancelled.ticket.status).toBe('cancelled');
    expect(cancelled.event.going.totalCount).toBe(initial.event.going.totalCount - 1);

    await restore.click();
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
    const restored = await readEventState(request);
    expect(restored.event.registration.status).toBe('going');
    expect(restored.ticket.status).toBe('valid');
    expect(restored.event.going.totalCount).toBe(initial.event.going.totalCount);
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
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth).toBe(viewport.width);
    });
  }

  test('opens and closes secondary navigation on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const menu = page.getByRole('button', { name: 'Menu' });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});
