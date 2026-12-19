import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';
import type { EventDetail, EventTicket } from '@/types/event';

const api = getMockApiBaseUrl();
const eventUrl = `${api}/api/events/${DEFAULT_EVENT_SLUG}`;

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

function ticketButton(page: Page) {
  return page.getByRole('button', { name: 'Show ticket QR code' });
}

test.beforeEach(async ({ request }) => {
  await expect(await request.post(`${api}/api/reset`)).toBeOK();
});

test.afterEach(async ({ request }) => {
  await expect(await request.post(`${api}/api/reset`)).toBeOK();
});

test.describe('Event details', () => {
  test('renders the current event, community, attendees and registration', async ({ page, request }) => {
    const event = await readEvent(request);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    await expect(page.getByRole('link', { name: new RegExp(event.venue.name) })).toHaveAttribute('href', event.venue.mapUrl);
    for (const text of [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.presentedBy.name,
      event.presentedBy.description,
      `${event.going.totalCount} Going`,
      event.going.summaryText,
      event.registration.readiness.summary,
      event.about.heading,
    ]) {
      await expect(page.getByText(text)).toBeVisible();
    }
    for (const host of event.hostedBy) {
      await expect(page.getByRole('complementary').getByText(host.name)).toBeVisible();
    }
    await expect(page.getByText(/You['’]re In/)).toBeVisible();
    await expect(page.getByRole('main')).toContainText(event.registration.confirmationMessage);
  });

  test('shows the attendee pass and returns focus after Escape', async ({ page, request }) => {
    const ticket = await readTicket(request);
    await page.goto('/');
    await ticketButton(page).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveAccessibleName(ticket.eventTitle);
    const qr = dialog.getByRole('img');
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    expect(decodeURIComponent(await qr.getAttribute('src') ?? '')).toContain(ticket.qrCodeImageUrl);
    await expect(dialog.getByText(ticket.attendeeName)).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(ticketButton(page)).toBeFocused();
  });

  test('downloads the calendar from the app and preserves the event data', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Add to Calendar' }).click();
    const file = await download;
    expect(new URL(file.url()).pathname).toBe('/api/calendar');
    expect(file.suggestedFilename()).toMatch(/\.ics$/);
    expect(await file.failure()).toBeNull();

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toMatch(/^text\/calendar/);
    const calendar = await response.text();
    expect(calendar).toBe(await (await request.get(`${eventUrl}/calendar.ics`)).text());
    expect(calendar).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
    expect(calendar).toContain('BEGIN:VEVENT\r\n');
    expect(calendar).toContain(`SUMMARY:${event.title}\r\n`);
    expect(calendar).toMatch(/END:VEVENT\r\nEND:VCALENDAR\r\n$/);
  });
});

test.describe('Registration and preferences', () => {
  test('toggles subscription in both directions', async ({ page, request }) => {
    const { isSubscribed } = (await readEvent(request)).presentedBy;
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Subscribe' });
    await expect(toggle).toHaveAttribute('aria-pressed', String(isSubscribed));
    for (const next of [!isSubscribed, isSubscribed]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(next));
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(next);
      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed', String(next));
    }
  });

  test('saves each reminder channel and shows the active choice', async ({ page, request }) => {
    const { readiness } = (await readEvent(request)).registration;
    await page.goto('/');
    const trigger = page.getByRole('button', { name: new RegExp(readiness.title) });
    const dialog = page.getByRole('dialog');
    let current = readiness.reminderChannel;
    for (const channel of ['SMS', 'None', 'Email'] as const) {
      await trigger.click();
      await expect(dialog.getByRole('radio', { name: current })).toBeChecked();
      await dialog.getByRole('radio', { name: channel }).check();
      await dialog.getByRole('button', { name: 'Save' }).click();
      await expect(dialog).toBeHidden();
      const saved = (await readEvent(request)).registration.readiness;
      expect(saved.reminderChannel).toBe(channel);
      await expect(trigger).toContainText(saved.summary);
      current = channel;
    }
  });

  test('requires confirmation, cancels and restores attendance and ticket validity', async ({ page, request }) => {
    const { going } = await readEvent(request);
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /canceling your registration/i });
    const dialog = page.getByRole('dialog');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Keep Registration' }).click();
    await expect(dialog).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await trigger.click();
    await dialog.getByRole('button', { name: 'Cancel Registration' }).click();
    const restore = page.getByRole('button', { name: 'Register Again' });
    await expect(restore).toBeVisible();
    await expect(ticketButton(page)).toBeHidden();
    await expect(page.getByText(`${going.totalCount - 1} Going`)).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await readTicket(request)).status).toBe('cancelled');

    await page.reload();
    await restore.click();
    await expect(ticketButton(page)).toBeVisible();
    await expect(page.getByText(`${going.totalCount} Going`)).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await readTicket(request)).status).toBe('valid');
  });
});

test.describe('Event communication', () => {
  for (const form of [
    { title: 'Invite a Friend', field: 'Email', submit: 'Send Invite', invalid: 'invalid', error: /valid email/i, value: 'ruby@example.com' },
    { title: 'Contact the Host', field: 'Message', submit: 'Send Message', invalid: '  ', error: /message cannot be empty/i, value: 'Which floor is the meeting on?', path: 'contact-host', id: 'msg_2' },
    { title: 'Report Event', field: 'Reason', submit: 'Submit Report', invalid: '  ', error: /reason cannot be empty/i, value: 'The location is incorrect.', path: 'report', id: 'rpt_2' },
  ]) {
    test(`${form.title} rejects invalid input and stores a single valid submission`, async ({ page, request }) => {
      await page.goto('/');
      await page.getByRole('button', { name: form.title }).click();
      const dialog = page.getByRole('dialog');
      const input = dialog.getByRole('textbox', { name: form.field });
      const submit = dialog.getByRole('button', { name: form.submit });
      await input.fill(form.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toContainText(form.error);

      await input.fill(form.value);
      await submit.click();
      await expect(dialog).toBeHidden();
      if (form.path) {
        // These write-only collections assign sequential IDs from their stored length.
        const probe = await request.post(`${eventUrl}/${form.path}`, {
          data: { [form.field.toLowerCase()]: 'Check stored count' },
        });
        await expect(probe).toBeOK();
        expect((await probe.json()).entry.id).toBe(form.id);
      } else {
        expect((await readEvent(request)).registration.invitedEmails).toEqual([form.value]);
      }
    });
  }
});

test.describe('Responsive layout', () => {
  for (const [width, height] of [[1440, 900], [834, 1194], [390, 844]]) {
    test(`${width}x${height} fits the viewport and exposes navigation`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        let shift = 0;
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            const layout = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!layout.hadRecentInput) {
              shift += layout.value;
            }
          }
        }).observe({ type: 'layout-shift', buffered: true });
        Object.defineProperty(window, 'initialLayoutShift', { get: () => shift });
      });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => Reflect.get(window, 'initialLayoutShift'))).toBeLessThanOrEqual(0.05);
      const menu = page.getByLabel('Menu', { exact: true });
      const links = ['Events', 'Calendars', 'Discover'].map(name => page.getByRole('link', { name, exact: true }));
      const checkWidth = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      };

      await checkWidth();
      if (width < 768) {
        for (const link of links) {
          await expect(link).toBeHidden();
        }
        await menu.press('Enter');
        await expect(page.getByRole('navigation', { name: 'Events' })).toBeVisible();
        const smallTargets = await page.locator('a:visible, button:visible, summary:visible').evaluateAll(nodes =>
          nodes.filter(node => {
            const rect = node.getBoundingClientRect();
            return rect.width < 44 || rect.height < 44;
          }).map(node => node.outerHTML)
        );
        expect(smallTargets).toEqual([]);
        await checkWidth();
      } else {
        await expect(menu).toBeHidden();
      }
      for (const link of links) {
        await expect(link).toBeVisible();
      }
      if (width < 768) {
        await menu.click();
        await expect(page.getByRole('navigation', { name: 'Events' })).toBeHidden();
      }
      await ticketButton(page).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
      await checkWidth();
    });
  }
});
