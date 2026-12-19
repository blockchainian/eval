import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const api = getMockApiBaseUrl() + '/api';
const eventUrl = api + '/events/' + DEFAULT_EVENT_SLUG;

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  await expect(response).toBeOK();
  return response.json();
}

async function readTicket(request: APIRequestContext): Promise<EventTicket> {
  const response = await request.get(eventUrl + '/ticket');
  await expect(response).toBeOK();
  return response.json();
}

async function resetStore({ request }: { request: APIRequestContext }) {
  await expect(await request.post(api + '/reset')).toBeOK();
}

test.beforeEach(resetStore);

test.describe('Event details', () => {
  test('searches the available event and explains wallet availability', async ({
    page,
    request,
  }) => {
    const event = await readEvent(request);
    await page.goto('/');
    await page.getByRole('button', { name: 'Search' }).click();
    const dialog = page.getByRole('dialog');
    const search = dialog.getByRole('searchbox');
    await search.fill('unmatched query');
    await expect(dialog.getByRole('status')).toHaveText('No matching events');
    await search.fill(event.title.toLowerCase());
    await dialog.getByRole('link', { name: event.title }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Apple Wallet' }).click();
    await expect(dialog).toContainText('ticket QR code');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  });

  test('shows the current schedule, venue, community, attendees and registration', async ({
    page,
    request,
  }) => {
    const event = await readEvent(request);
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    for (const text of [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.schedule.startsInLabel,
      event.presentedBy.name,
      event.presentedBy.description,
      event.going.summaryText,
      ...event.hostedBy.map((host) => host.name),
    ]) {
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute(
      'href',
      event.venue.mapUrl,
    );
    await expect(
      page.getByRole('heading', { name: event.going.totalCount + ' Going' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText(event.registration.confirmationMessage)).toBeVisible();
    await expect(page.getByRole('heading', { name: event.about.heading })).toBeVisible();
    for (const segment of event.about.blocks.flatMap((block) => block.segments)) {
      if (segment.href) {
        const link = page.getByRole('link', { name: segment.text });
        await expect(link).toHaveAttribute('href', segment.href);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', /noopener/);
        await expect(link).toHaveAttribute('rel', /noreferrer/);
      }
    }
  });

  test('opens the ticket and returns focus on Escape', async ({ page, request }) => {
    const ticket = await readTicket(request);
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /QR|ticket/i });
    await trigger.click();

    const dialog = page.getByRole('dialog');
    const qr = dialog.getByRole('img');
    await expect(qr).toBeVisible();
    await expect
      .poll(() => qr.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    expect(decodeURIComponent((await qr.getAttribute('src')) ?? '')).toContain(
      ticket.qrCodeImageUrl,
    );
    for (const text of [
      ticket.eventTitle,
      'Name',
      ticket.attendeeName,
      'Email',
      ticket.attendeeEmail,
    ]) {
      await expect(dialog.getByText(text, { exact: true })).toBeVisible();
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the calendar with the full upstream event', async ({ page, request }) => {
    await page.goto('/');
    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const downloaded = page.waitForEvent('download');
    await calendar.click();
    expect((await downloaded).suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['content-disposition']).toMatch(/attachment;.*\.ics/);
    const body = await response.text();
    expect(body).toEqual(await (await request.get(eventUrl + '/calendar.ics')).text());
    expect(body.trim().split('\r\n')).toEqual(
      expect.arrayContaining([
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        'SUMMARY:' + (await readEvent(request)).title,
        'END:VEVENT',
        'END:VCALENDAR',
      ]),
    );
  });
});

test.describe('Event actions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });
  test.afterEach(resetStore);

  test('persists both subscription states', async ({ page, request }) => {
    const toggle = page.getByRole('button', { name: /subscribe/i });
    const initial = (await readEvent(request)).presentedBy.isSubscribed;
    await expect(toggle).toHaveAttribute('aria-pressed', String(initial));

    for (const subscribed of [!initial, initial]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
      await expect
        .poll(async () => (await readEvent(request)).presentedBy.isSubscribed)
        .toBe(subscribed);
      await expect(toggle).toBeEnabled();
    }
  });

  test('updates and restores reminder settings', async ({ page, request }) => {
    const { readiness } = (await readEvent(request)).registration;
    const trigger = page.getByRole('button', { name: new RegExp(readiness.title) });
    const dialog = page.getByRole('dialog');
    await expect(trigger).toContainText(readiness.summary);

    let previous = readiness.reminderChannel;
    for (const channel of ['SMS', 'None', 'Email'] as const) {
      await trigger.click();
      await expect(dialog.getByRole('radio', { name: previous })).toBeChecked();
      await dialog.getByRole('radio', { name: channel }).check();
      await dialog.getByRole('button', { name: /save/i }).click();
      await expect(dialog).toBeHidden();

      await expect(trigger).toContainText('Reminder: ' + channel);
      await expect
        .poll(async () => (await readEvent(request)).registration.readiness.reminderChannel)
        .toBe(channel);
      previous = channel;
    }
  });

  for (const [action, invalid, valid] of [
    ['Invite a Friend', 'invalid-email', 'friend@example.org'],
    ['Contact the Host', '   ', 'Is the venue wheelchair accessible?'],
    ['Report Event', '   ', 'The venue information is outdated.'],
  ]) {
    test(action + ' validates and saves the submission', async ({ page, request }) => {
      await page.getByText(action, { exact: true }).click();
      const dialog = page.getByRole('dialog');
      const input = dialog.getByRole('textbox');
      const submit = dialog
        .locator('form button')
        .filter({ hasText: /send|invite|submit|report/i });
      await input.fill(invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(/\S/);

      await input.fill(valid);
      await submit.click();
      await expect(dialog.getByRole('status')).toHaveText(/\S/);

      if (action === 'Invite a Friend') {
        expect((await readEvent(request)).registration.invitedEmails).toEqual([valid]);
      } else {
        const response = await request.get(api + '/test/messages');
        await expect(response).toBeOK();
        expect(await response.json()).toMatchObject(
          action === 'Contact the Host'
            ? { hostMessages: [{ message: valid }], reports: [] }
            : { hostMessages: [], reports: [{ reason: valid }] },
        );
      }
    });
  }

  test('requires cancellation confirmation and restores the ticket and going count', async ({
    page,
    request,
  }) => {
    const { going } = await readEvent(request);
    const cancel = page.getByText('canceling your registration', { exact: true });
    const ticket = page.getByRole('button', { name: /QR|ticket/i });
    const dialog = page.getByRole('dialog');
    await cancel.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await cancel.click();
    await dialog.getByRole('button', { name: /cancel registration/i }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(ticket).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: going.totalCount - 1 + ' Going' }),
    ).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await readTicket(request)).status).toBe('cancelled');

    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(ticket).toBeVisible();
    await expect(page.getByRole('heading', { name: going.totalCount + ' Going' })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await readTicket(request)).status).toBe('valid');
  });
});

test.describe('Responsive layout', () => {
  for (const [width, height] of [
    [1440, 900],
    [834, 1194],
    [390, 844],
  ]) {
    test(`fits ${width} × ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if ('hadRecentInput' in entry && !entry.hadRecentInput && 'value' in entry) {
              const root = document.documentElement;
              root.dataset.shift = String(Number(root.dataset.shift ?? 0) + Number(entry.value));
            }
          }
        });
        observer.observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.cover img').evaluate((image) => (image as HTMLImageElement).decode());
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      expect(Number(await page.locator('html').getAttribute('data-shift'))).toBeLessThanOrEqual(
        0.05,
      );
      const checkWidth = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      };
      await checkWidth();

      if (width >= 1024) {
        await expect(page.getByRole('button', { name: /Get Ready for the Event/i })).toBeInViewport(
          { ratio: 1 },
        );
      }
      if (width < 768) {
        const targets = await page.locator('a:visible, button:visible').evaluateAll((elements) =>
          elements.map((element) => {
            const { width, height, left, top, bottom, right } = element.getBoundingClientRect();
            return {
              name: element.outerHTML.slice(0, 90),
              width,
              height,
              left,
              top,
              bottom,
              right,
            };
          }),
        );
        expect(targets.filter((target) => target.width < 44 || target.height < 44)).toEqual([]);
        for (const [index, target] of targets.entries()) {
          for (const other of targets.slice(index + 1)) {
            const gap = Math.max(
              target.left - other.right,
              other.left - target.right,
              target.top - other.bottom,
              other.top - target.bottom,
            );
            expect(gap, target.name + ' next to ' + other.name).toBeGreaterThanOrEqual(8);
          }
        }
        const menu = page.getByRole('button', { name: /menu/i });
        await expect(page.getByText('Calendars', { exact: true })).toBeHidden();
        await menu.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog');
        for (const label of ['Calendars', 'Discover', 'Create Event']) {
          await expect(dialog.getByText(label, { exact: true })).toBeVisible();
        }
        await checkWidth();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(menu).toBeFocused();

        await page.getByRole('button', { name: /QR|ticket/i }).click();
        await expect(dialog).toBeVisible();
        await checkWidth();
        const email = dialog.getByText(/@/);
        await expect(email).toHaveCSS('text-overflow', 'ellipsis');
        await expect(email).toHaveCSS('white-space', 'nowrap');
      }
    });
  }
});
