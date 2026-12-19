import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';
import type { EventDetail, EventTicket } from '@/types/event';

const api = getMockApiBaseUrl();
const eventUrl = `${api}/api/events/${DEFAULT_EVENT_SLUG}`;
const ticketButton = { name: 'Show ticket QR code' };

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

test.beforeEach(async ({ request }) => {
  await expect(await request.post(`${api}/api/reset`)).toBeOK();
});

test.describe('Event details', () => {
  test('shows the current event, community and registration', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    for (const text of [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.schedule.startsInLabel,
      event.venue.name,
      event.presentedBy.name,
      event.presentedBy.description,
      ...event.hostedBy.map(host => host.name),
      `${event.going.totalCount} Going`,
      event.going.summaryText,
      event.about.heading,
    ]) {
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('link', { name: new RegExp(event.venue.name) })).toContainText(event.venue.city);
    await expect(page.getByText(/You['’]re In/i)).toBeVisible();
    await expect(page.getByRole('button', { name: event.registration.readiness.title }))
      .toContainText(event.registration.readiness.summary);
    await expect(page.locator('main')).toContainText(event.registration.confirmationMessage);
  });

  test('displays the attendee pass and returns focus on Escape', async ({ page, request }) => {
    const ticket = await readTicket(request);
    await page.goto('/');
    const trigger = page.getByRole('button', ticketButton);
    await trigger.click();

    const pass = page.getByRole('dialog');
    await expect(pass).toHaveAccessibleName(ticket.eventTitle);
    await expect(pass.getByText(ticket.attendeeName)).toBeVisible();
    await expect(pass.getByText(ticket.attendeeEmail)).toBeVisible();
    const qr = pass.getByRole('img');
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) =>
      image.naturalWidth > 0
    )).toBe(true);
    expect(decodeURIComponent(await qr.getAttribute('src') ?? '')).toContain(ticket.qrCodeImageUrl);

    await page.keyboard.press('Escape');
    await expect(pass).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the API calendar with matching event details', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const download = page.waitForEvent('download');
    await calendar.click();
    expect((await download).suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toMatch(/^text\/calendar/);
    const content = await response.text();
    expect(content).toEqual(await (await request.get(`${eventUrl}/calendar.ics`)).text());
    expect(content).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
    expect(content).toContain('BEGIN:VEVENT');
    expect(content).toContain(`SUMMARY:${event.title}`);
    expect(content).toContain(`LOCATION:${event.venue.name}`);
    expect(content).toMatch(/END:VEVENT\r\nEND:VCALENDAR\r\n$/);
  });
});

test.describe('Registration and community actions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await expect(await request.post(`${api}/api/reset`)).toBeOK();
  });

  test('toggles the subscription in both directions', async ({ page, request }) => {
    const initial = (await readEvent(request)).presentedBy.isSubscribed;
    const subscribe = page.getByRole('button', { name: /subscribe/i });
    await expect(subscribe).toHaveAttribute('aria-pressed', String(initial));

    for (const subscribed of [!initial, initial]) {
      await subscribe.click();
      await expect(subscribe).toHaveAttribute('aria-pressed', String(subscribed));
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(subscribed);
    }
    await page.reload();
    await expect(subscribe).toHaveAttribute('aria-pressed', String(initial));
  });

  test('changes and disables reminders', async ({ page, request }) => {
    const { readiness } = (await readEvent(request)).registration;
    const dialog = page.getByRole('dialog');
    for (const channel of ['SMS', 'None', 'Email']) {
      await page.getByRole('button', { name: readiness.title }).click();
      await dialog.getByLabel('Reminder').selectOption(channel);
      await dialog.getByRole('button', { name: 'Save' }).click();
      await expect(dialog).toBeHidden();

      const saved = (await readEvent(request)).registration.readiness;
      expect(saved.reminderChannel).toBe(channel);
      await expect(page.getByText(saved.summary)).toBeVisible();
    }
  });

  for (const form of [
    { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite', invalid: 'bad-email',
      error: 'Please provide a valid email address.', value: 'friend@example.com' },
    { title: 'Contact the Host', label: 'Message', submit: 'Send Message', invalid: '  ',
      error: 'Message cannot be empty.', value: 'Will the slides be shared?',
      path: 'contact-host', nextId: 'msg_2' },
    { title: 'Report Event', label: 'Reason', submit: 'Submit Report', invalid: '  ',
      error: 'Reason cannot be empty.', value: 'The venue address is incorrect.',
      path: 'report', nextId: 'rpt_2' },
  ]) {
    test(`${form.title} rejects invalid input and persists one submission`, async ({ page, request }) => {
      await page.getByRole('button', { name: form.title }).click();
      const dialog = page.getByRole('dialog');
      const field = dialog.getByLabel(form.label);
      const submit = dialog.getByRole('button', { name: form.submit });
      await field.fill(form.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(form.error);

      await field.fill(form.value);
      await submit.click();
      await expect(dialog).toBeHidden();
      if (form.path) {
        // These write-only endpoints assign sequential IDs within each reset store.
        const probe = await request.post(`${eventUrl}/${form.path}`, {
          data: { [form.label.toLowerCase()]: 'Second submission' },
        });
        await expect(probe).toBeOK();
        expect((await probe.json()).entry.id).toBe(form.nextId);
      } else {
        expect((await readEvent(request)).registration.invitedEmails).toEqual([form.value]);
      }
    });
  }

  test('requires confirmation, invalidates the pass and restores registration', async ({ page, request }) => {
    const initial = await readEvent(request);
    const cancel = page.getByRole('button', { name: 'canceling your registration' });
    const dialog = page.getByRole('dialog');
    await cancel.click();
    await dialog.getByRole('button', { name: 'Keep Registration' }).click();
    await expect(dialog).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await cancel.click();
    await dialog.getByRole('button', { name: 'Cancel Registration' }).click();
    const restore = page.getByRole('button', { name: 'Register Again' });
    await expect(restore).toBeVisible();
    await expect(page.getByRole('button', ticketButton)).toBeHidden();
    await expect(page.getByText(`${initial.going.totalCount - 1} Going`)).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await readTicket(request)).status).toBe('cancelled');

    await page.reload();
    await restore.click();
    await expect(page.getByText(/You['’]re In/i)).toBeVisible();
    await expect(page.getByRole('button', ticketButton)).toBeVisible();
    await expect(page.getByText(`${initial.going.totalCount} Going`)).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await readTicket(request)).status).toBe('valid');
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits ${viewport.width}×${viewport.height} with appropriate navigation`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const overflow = () => page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(await overflow()).toBe(0);

      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      const links = ['Events', 'Calendars', 'Discover'].map(name =>
        page.getByRole('link', { name, exact: true })
      );
      if (viewport.width < 768) {
        const targets = await page.locator('button:visible, a:visible').evaluateAll(elements =>
          elements.map(element => element.getBoundingClientRect().toJSON())
        );
        for (const [index, target] of targets.entries()) {
          expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44);
          for (const other of targets.slice(index + 1)) {
            const gap = Math.max(
              other.left - target.right, target.left - other.right,
              other.top - target.bottom, target.top - other.bottom,
            );
            expect(gap).toBeGreaterThanOrEqual(8);
          }
        }

        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        for (const link of links) {
          await expect(link).toBeHidden();
        }
        await menu.click();
        await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
        for (const link of links) {
          await expect(link).toBeVisible();
        }
        expect(await overflow()).toBe(0);
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
      } else {
        await expect(menu).toBeHidden();
        for (const link of links) {
          await expect(link).toBeVisible();
        }
      }

      await page.getByRole('button', ticketButton).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await overflow()).toBe(0);
    });
  }
});
