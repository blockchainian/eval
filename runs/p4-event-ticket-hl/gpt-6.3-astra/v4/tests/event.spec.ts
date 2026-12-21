import { readFile } from 'node:fs/promises';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const api = `${getMockApiBaseUrl()}/api`;
const eventUrl = `${api}/events/${DEFAULT_EVENT_SLUG}`;

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  await expect(response).toBeOK();
  return response.json();
}

async function resetStore({ request }: { request: APIRequestContext }) {
  await expect(await request.post(`${api}/reset`)).toBeOK();
}

test.beforeEach(resetStore);

test.describe('Event details', () => {
  test('displays the registered attendee and event from the API', async ({ page, request }) => {
    const event = await readEvent(request);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    const venue = page.getByRole('link', { name: new RegExp(event.venue.name) });
    await expect(venue).toHaveAttribute('href', event.venue.mapUrl);
    await expect(venue).toContainText(event.venue.city);
    await expect(page.getByRole('main')).toContainText(event.registration.confirmationMessage);
    for (const value of [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.presentedBy.name,
      ...event.hostedBy.map((host) => host.name),
      `${event.going.totalCount} Going`,
      event.going.summaryText,
      event.registration.readiness.summary,
      event.about.heading,
    ]) {
      await expect(page.getByText(value, { exact: true })).toBeVisible();
    }
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
  });

  test('opens the attendee pass and returns keyboard focus on Escape', async ({
    page,
    request,
  }) => {
    const ticket: EventTicket = await (await request.get(`${eventUrl}/ticket`)).json();
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /QR|ticket/i });
    await trigger.click();

    const pass = page.getByRole('dialog');
    await expect(pass).toBeVisible();
    await expect(pass.getByText(ticket.eventTitle)).toBeVisible();
    await expect(pass.getByText(ticket.attendeeName)).toBeVisible();
    await expect(pass.getByText(ticket.attendeeEmail)).toBeVisible();
    const qr = pass.getByRole('img');
    await expect(qr).toBeVisible();
    await expect
      .poll(() =>
        qr.evaluate((img: HTMLImageElement) =>
          img.naturalWidth > 0 ? decodeURIComponent(img.currentSrc) : '',
        ),
      )
      .toContain(ticket.qrCodeImageUrl);

    await page.keyboard.press('Escape');
    await expect(pass).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the event calendar through the app route', async ({ page, request }) => {
    const event = await readEvent(request);
    await page.goto('/');
    const calendar = page.getByRole('link', { name: /add to calendar/i });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const pendingDownload = page.waitForEvent('download');
    await calendar.click();
    const download = await pendingDownload;
    expect(download.suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/calendar');
    const content = await readFile(await download.path(), 'utf8');
    expect(content).toBe(await response.text());
    const lines = content.trim().split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    expect(lines).toEqual(
      expect.arrayContaining([
        'VERSION:2.0',
        'BEGIN:VEVENT',
        'END:VEVENT',
        `SUMMARY:${event.title}`,
        `LOCATION:${event.venue.name}, ${event.venue.address}`,
        expect.stringMatching(/^DTSTART:\d{8}T\d{6}Z$/),
        expect.stringMatching(/^DTEND:\d{8}T\d{6}Z$/),
      ]),
    );
  });
});

test.describe('Event actions', () => {
  test.afterEach(resetStore);
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('toggles the community subscription in both directions', async ({ page, request }) => {
    const toggle = page.getByRole('button', { name: /subscrib/i });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    for (const subscribed of [false, true]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
      await expect
        .poll(async () => (await readEvent(request)).presentedBy.isSubscribed)
        .toBe(subscribed);
    }
  });

  test('saves each reminder choice', async ({ page, request }) => {
    const trigger = page.getByRole('button', { name: /get ready for the event/i });
    const dialog = page.getByRole('dialog');
    for (const channel of ['SMS', 'None', 'Email']) {
      await trigger.click();
      await dialog.getByRole('radio', { name: channel }).check();
      await dialog.getByRole('button', { name: /save/i }).click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toContainText(`Reminder: ${channel}`);
      await expect
        .poll(async () => (await readEvent(request)).registration.readiness.reminderChannel)
        .toBe(channel);
    }
  });

  for (const form of [
    {
      trigger: 'Invite a Friend',
      submit: 'Send Invite',
      invalid: 'invalid',
      valid: 'friend@example.com',
    },
    {
      trigger: 'Contact the Host',
      submit: 'Send Message',
      invalid: '   ',
      valid: 'Is there bike parking?',
      endpoint: 'contact-host',
      field: 'message',
      nextId: 'msg_2',
    },
    {
      trigger: 'Report Event',
      submit: 'Submit Report',
      invalid: '   ',
      valid: 'Duplicate event listing',
      endpoint: 'report',
      field: 'reason',
      nextId: 'rpt_2',
    },
  ]) {
    test(`${form.trigger} rejects invalid input and saves one submission`, async ({
      page,
      request,
    }) => {
      await page.getByRole('button', { name: form.trigger }).click();
      const dialog = page.getByRole('dialog');
      const input = dialog.getByRole('textbox');
      const submit = dialog.getByRole('button', { name: form.submit });
      await input.fill(form.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await input.fill(form.valid);
      await submit.click();
      await expect(dialog).toBeHidden();
      if (form.endpoint) {
        // These write-only endpoints assign sequential IDs from the stored entries.
        const probe = await request.post(`${eventUrl}/${form.endpoint}`, {
          data: { [form.field]: 'Check submission count' },
        });
        await expect(probe).toBeOK();
        expect((await probe.json()).entry.id).toBe(form.nextId);
      } else {
        expect((await readEvent(request)).registration.invitedEmails).toEqual([form.valid]);
      }
    });
  }

  test('requires confirmation and restores the pass and attendance on re-registration', async ({
    page,
    request,
  }) => {
    const event = await readEvent(request);
    const cancel = page.getByRole('button', { name: /canceling your registration/i });
    const dialog = page.getByRole('dialog');
    await cancel.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await cancel.click();
    await dialog.getByRole('button', { name: /cancel registration/i }).click();
    const restore = page.getByRole('button', { name: 'Register Again' });
    await expect(restore).toBeVisible();
    await expect(page.getByText(`${event.going.totalCount - 1} Going`)).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await (await request.get(`${eventUrl}/ticket`)).json()).status).toBe('cancelled');

    await restore.click();
    await expect(page.getByText(/you['’]re in/i)).toBeVisible();
    await expect(page.getByText(`${event.going.totalCount} Going`)).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await (await request.get(`${eventUrl}/ticket`)).json()).status).toBe('valid');
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits ${viewport.width} × ${viewport.height} and exposes navigation`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        let shift = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const { value, hadRecentInput } = entry as PerformanceEntry & {
              value: number;
              hadRecentInput: boolean;
            };
            if (!hadRecentInput) {
              shift += value;
            }
          }
          document.documentElement.dataset.shift = String(shift);
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => Number(document.documentElement.dataset.shift ?? 0)),
      ).toBeLessThanOrEqual(0.05);
      const discover = page.getByRole('link', { name: 'Discover' });
      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(await overflow()).toBeLessThanOrEqual(0);

      if (viewport.width < 768) {
        await expect(discover).toBeHidden();
        const controls = page.locator('a:visible, button:visible');
        const targets = await controls.evaluateAll((elements) =>
          elements.map((element) => {
            const { width, height, left, top, right, bottom } = element.getBoundingClientRect();
            return {
              width,
              height,
              left,
              top,
              right,
              bottom,
              name: element.getAttribute('aria-label') || element.textContent,
            };
          }),
        );
        for (const [index, target] of targets.entries()) {
          expect(Math.min(target.width, target.height), target.name ?? '').toBeGreaterThanOrEqual(
            44,
          );
          for (const other of targets.slice(index + 1)) {
            const gap = Math.max(
              target.left - other.right,
              other.left - target.right,
              target.top - other.bottom,
              other.top - target.bottom,
            );
            expect(gap, `${target.name} and ${other.name}`).toBeGreaterThanOrEqual(8);
          }
        }
        await menu.press('Enter');
        await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
        await expect(discover).toBeVisible();
        expect(await overflow()).toBeLessThanOrEqual(0);
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
      } else {
        await expect(menu).toBeHidden();
        await expect(discover).toBeVisible();
      }
    });
  }
});
