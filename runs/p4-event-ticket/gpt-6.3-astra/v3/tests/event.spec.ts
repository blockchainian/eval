import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const api = getMockApiBaseUrl();
const eventUrl = `${api}/api/events/${DEFAULT_EVENT_SLUG}`;

async function reset(request: APIRequestContext) {
  await expect(await request.post(`${api}/api/reset`)).toBeOK();
}

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  return (await request.get(eventUrl, { failOnStatusCode: true })).json();
}

async function readTicket(request: APIRequestContext): Promise<EventTicket> {
  return (await request.get(`${eventUrl}/ticket`, { failOnStatusCode: true })).json();
}

async function expectPageFits(page: Page) {
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test.describe('Event details', () => {
  test('shows the current schedule, venue, organizers and registration', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    for (const text of [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.presentedBy.name,
      ...event.hostedBy.map(host => host.name),
      `${event.going.totalCount} Going`,
      event.going.summaryText,
      event.about.heading,
    ]) {
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('link', { name: new RegExp(event.venue.name) }))
      .toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('main')).toContainText(event.registration.confirmationMessage);
  });

  test('opens a readable ticket and returns focus on Escape', async ({ page, request }) => {
    const ticket = await readTicket(request);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /ticket|qr/i });
    await trigger.click();

    const dialog = page.getByRole('dialog');
    const image = dialog.getByRole('img');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(dialog).toContainText(ticket.eventTitle);
    await expect(dialog).toContainText(ticket.attendeeName);
    await expect(dialog).toContainText(ticket.attendeeEmail);
    await expectPageFits(page);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the event calendar from the application', async ({ page, request }) => {
    await page.goto('/');
    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const download = page.waitForEvent('download');
    await calendar.click();
    expect((await download).suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toMatch(/^text\/calendar/);
    const body = await response.text();
    expect(body).toEqual(await (await request.get(`${eventUrl}/calendar.ics`)).text());
    expect(body).toMatch(/^BEGIN:VCALENDAR\s+VERSION:2\.0.*BEGIN:VEVENT.*DTSTART:.*DTEND:.*END:VEVENT\s+END:VCALENDAR\s*$/s);
  });
});

test.describe('Event actions', () => {
  test.afterEach(async ({ request }) => {
    await reset(request);
  });

  test('changes subscription in both directions', async ({ page, request }) => {
    const initial = (await readEvent(request)).presentedBy.isSubscribed;
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /subscribe/i });
    await expect(toggle).toHaveAttribute('aria-pressed', String(initial));

    for (const subscribed of [!initial, initial]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(subscribed);
    }
  });

  test('saves each reminder channel and refreshes the summary', async ({ page, request }) => {
    const { readiness } = (await readEvent(request)).registration;
    await page.goto('/');
    for (const channel of ['SMS', 'None', 'Email']) {
      await page.getByText(readiness.title, { exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('radio', { name: channel }).check();
      await dialog.getByRole('button', { name: /save/i }).click();
      await expect(dialog).toBeHidden();
      const saved = (await readEvent(request)).registration.readiness;
      expect(saved.reminderChannel).toBe(channel);
      await expect(page.getByText(saved.summary)).toBeVisible();
    }
  });

  for (const scenario of [
    { title: 'Invite a Friend', field: 'email', invalid: 'no-at-sign', valid: 'friend@example.com' },
    { title: 'Contact the Host', field: 'message', invalid: '   ', valid: 'Is the venue accessible?' },
    { title: 'Report Event', field: 'reason', invalid: '   ', valid: 'Incorrect venue details' },
  ]) {
    test(`${scenario.title} rejects invalid input and saves a corrected submission`, async ({ page, request }) => {
      await page.goto('/');
      await page.getByText(scenario.title, { exact: true }).click();
      const dialog = page.getByRole('dialog');
      const field = dialog.getByRole('textbox');
      const submit = dialog.locator('button[type="submit"]');
      await field.fill(scenario.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(/\S/);

      await field.fill(scenario.valid);
      await submit.click();
      await expect(dialog).toBeHidden();

      if (scenario.field === 'email') {
        expect((await readEvent(request)).registration.invitedEmails).toEqual([scenario.valid]);
      } else {
        // These write-only collections assign sequential IDs starting at 1 after reset.
        const contact = scenario.field === 'message';
        const next = await request.post(`${eventUrl}/${contact ? 'contact-host' : 'report'}`, {
          data: { [scenario.field]: 'Follow-up' },
        });
        await expect(next).toBeOK();
        expect((await next.json()).entry.id).toBe(contact ? 'msg_2' : 'rpt_2');
      }
    });
  }

  test('requires confirmation, cancels and restores attendance and ticket', async ({ page, request }) => {
    const { going } = await readEvent(request);
    await page.goto('/');
    const cancel = page.getByText('canceling your registration', { exact: true });
    await cancel.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await cancel.click();
    await dialog.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByText(`${going.totalCount - 1} Going`, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /ticket|qr/i })).toHaveCount(0);
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await readTicket(request)).status).toBe('cancelled');

    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText(`${going.totalCount} Going`, { exact: true })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await readTicket(request)).status).toBe('valid');
  });
});

test.describe('Responsive layout', () => {
  for (const [width, height] of [[1440, 900], [834, 1194], [390, 844]]) {
    test(`fits ${width} × ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        const shifts: number[] = [];
        const tracker = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!shift.hadRecentInput) {
              shifts.push(shift.value);
            }
          }
        });
        tracker.observe({ type: 'layout-shift', buffered: true });
        Object.assign(window, { shifts });
      });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const shift = await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, img => img.decode()));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return (window as Window & typeof globalThis & { shifts: number[] }).shifts.reduce((sum, value) => sum + value, 0);
      });
      expect(shift).toBeLessThanOrEqual(0.05);
      await expectPageFits(page);
      if (width === 1440) {
        await expect(page.locator('#registration')).toBeInViewport({ ratio: 1 });
      }
      if (width === 390) {
        const targets = await page.locator('a:visible, button:visible').evaluateAll(elements =>
          elements.map(element => ({
            name: element.getAttribute('aria-label') ?? element.textContent,
            rect: element.getBoundingClientRect().toJSON(),
          })),
        );
        for (const [index, { name, rect }] of targets.entries()) {
          expect(Math.min(rect.width, rect.height), name).toBeGreaterThanOrEqual(44);
          for (const other of targets.slice(index + 1)) {
            const gap = Math.max(rect.left - other.rect.right, other.rect.left - rect.right,
              rect.top - other.rect.bottom, other.rect.top - rect.bottom);
            expect(gap, `${name} / ${other.name}`).toBeGreaterThanOrEqual(8);
          }
        }
        const menu = page.getByRole('button', { name: /menu/i, includeHidden: true });
        const calendars = page.getByText('Calendars', { exact: true }).filter({ visible: true });
        await expect(calendars).toHaveCount(0);
        await menu.press('Enter');
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await expect(calendars).toBeVisible();
        await expect(page.getByText('Discover', { exact: true }).filter({ visible: true })).toBeVisible();
        await expectPageFits(page);
        await page.keyboard.press('Escape');
        await expect(calendars).toHaveCount(0);
      }
    });
  }
});
