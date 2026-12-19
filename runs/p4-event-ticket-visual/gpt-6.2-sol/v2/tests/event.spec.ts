import { expect, test, type APIRequestContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createInitialStoreState } from '../mock-api/fixture';
import { getMockApiBaseUrl } from '../src/config/env';

const { event, ticket } = createInitialStoreState();
const apiUrl = getMockApiBaseUrl();
const eventUrl = `${apiUrl}/api/events/${event.slug}`;

async function reset(request: APIRequestContext) {
  expect(await request.post(`${apiUrl}/api/reset`)).toBeOK();
}

async function fetchState<T>(request: APIRequestContext, suffix = ''): Promise<T> {
  const response = await request.get(eventUrl + suffix);
  expect(response).toBeOK();
  return response.json();
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test.describe('Event detail', () => {
  test('renders the schedule, venue, community, hosts, attendance and registration', async ({ page }) => {
    expect((await page.goto('/'))?.ok()).toBe(true);

    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /ARC 380/ })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    await expect(page.getByText(event.presentedBy.description)).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(page.getByText(event.going.summaryText)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
    await expect(page.getByText(event.registration.confirmationMessage)).toBeVisible();
    await expect(page.getByRole('heading', { name: event.about.heading })).toBeVisible();
  });

  test.describe('Ticket and calendar', () => {
    test('opens the ticket, loads its QR image, and restores focus on Escape', async ({ page }) => {
      await page.goto('/');
      const trigger = page.getByRole('button', { name: 'Show ticket QR code' });
      await trigger.click();

      const dialog = page.getByRole('dialog', { name: ticket.eventTitle });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('heading', { name: ticket.eventTitle })).toBeVisible();
      const qr = dialog.getByRole('img', { name: 'Ticket QR code' });
      await expect(qr).toHaveAttribute('src', new RegExp(encodeURIComponent(ticket.qrCodeImageUrl)));
      await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      await expect(dialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
      await expect(dialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });

    test('downloads a valid calendar from the app route', async ({ page, request }) => {
      await page.goto('/');
      const response = await request.get('/api/calendar');
      expect(response).toBeOK();
      expect(response.headers()['content-type']).toContain('text/calendar');
      expect(response.headers()['content-disposition']).toContain('attachment');
      const content = await response.text();
      expect(content).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
      expect(content).toContain(`SUMMARY:${event.title}\r\n`);
      expect(content).toMatch(/DTSTART:\d{8}T\d{6}Z\r\n/);
      expect(content).toMatch(/END:VEVENT\r\nEND:VCALENDAR\r\n$/);

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: 'Add to Calendar' }).click(),
      ]);
      expect(new URL(download.url()).pathname).toBe('/api/calendar');
      expect(download.suggestedFilename()).toBe(`${event.slug}.ics`);
      expect(await readFile(await download.path(), 'utf8')).toBe(content);
    });
  });
});

test.describe('Event mutations', () => {
  test.afterEach(async ({ request }) => {
    await reset(request);
  });

  test('toggles community subscription and persists across reloads', async ({ page, request }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Subscribe to community' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toBeEnabled();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect((await fetchState<typeof event>(request)).presentedBy.isSubscribed).toBe(false);
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toBeEnabled();
    expect((await fetchState<typeof event>(request)).presentedBy.isSubscribed).toBe(true);
  });

  test('saves each reminder channel through the preferences dialog', async ({ page, request }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /Get Ready for the Event/ });
    const dialog = page.getByRole('dialog', { name: 'Reminder Preferences' });
    for (const channel of ['SMS', 'None', 'Email']) {
      await trigger.click();
      await dialog.getByRole('radio', { name: channel, exact: true }).check();
      await dialog.getByRole('button', { name: 'Save Reminder' }).click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toContainText(`Reminder: ${channel}`);
      expect((await fetchState<typeof event>(request)).registration.readiness.reminderChannel).toBe(channel);
    }
  });

  test('validates and persists an invitation', async ({ page, request }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const dialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const email = dialog.getByRole('textbox', { name: 'Email' });
    const submit = dialog.getByRole('button', { name: 'Send Invite' });

    await email.fill('invalid');
    await submit.click();
    await expect(dialog.getByRole('alert')).toHaveText('Please provide a valid email address.');
    expect((await fetchState<typeof event>(request)).registration.invitedEmails).toEqual([]);

    await email.fill('guest@example.org');
    await submit.click();
    await expect(dialog.getByRole('status')).toHaveText('Invitation sent.');
    expect((await fetchState<typeof event>(request)).registration.invitedEmails).toEqual(['guest@example.org']);
  });

  for (const form of [
    { title: 'Contact the Host', field: 'Message', submit: 'Send Message', suffix: '/contact-host', key: 'message', value: 'Is there step-free access?', status: 'Message sent.' },
    { title: 'Report Event', field: 'Reason', submit: 'Submit Report', suffix: '/report', key: 'reason', value: 'The venue listing needs review.', status: 'Report submitted.' },
  ]) {
    test(`validates and persists ${form.title}`, async ({ page, request }) => {
      await page.goto('/');
      await page.getByRole('button', { name: form.title }).click();
      const dialog = page.getByRole('dialog', { name: form.title });
      const field = dialog.getByRole('textbox', { name: form.field });
      const submit = dialog.getByRole('button', { name: form.submit });

      await field.fill('  ');
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(`${form.field} cannot be empty.`);
      expect(await fetchState(request, form.suffix)).toEqual([]);

      await field.fill(form.value);
      await submit.click();
      await expect(dialog.getByRole('status')).toHaveText(form.status);
      expect(await fetchState(request, form.suffix)).toEqual([
        expect.objectContaining({ [form.key]: form.value }),
      ]);
    });
  }

  test('requires confirmation, cancels the ticket, and registers again', async ({ page, request }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'canceling your registration' });
    const dialog = page.getByRole('dialog', { name: 'Cancel Registration?' });
    await trigger.click();
    await dialog.getByRole('button', { name: 'Keep Registration' }).click();
    expect((await fetchState<typeof event>(request)).registration.status).toBe('going');

    await trigger.click();
    await dialog.getByRole('button', { name: 'Cancel Registration', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
    await expect(page.getByRole('button', { name: /ticket QR/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: `${event.going.totalCount - 1} Going` })).toBeVisible();
    expect((await fetchState<typeof event>(request)).registration.status).toBe('cancelled');
    expect((await fetchState<typeof ticket>(request, '/ticket')).status).toBe('cancelled');

    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
    await expect(page.getByRole('button', { name: /ticket QR/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    expect((await fetchState<typeof event>(request)).registration.status).toBe('going');
    expect((await fetchState<typeof ticket>(request, '/ticket')).status).toBe('valid');
  });
});
