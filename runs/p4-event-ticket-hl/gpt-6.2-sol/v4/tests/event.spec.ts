import { expect } from '@playwright/test';
import { getMockApiBaseUrl } from '../src/config/env';
import { createInitialStoreState } from '../mock-api/fixture';
import { test } from './browser';

const { event, viewer, ticket } = createInitialStoreState();
const api = getMockApiBaseUrl();
const eventApi = `${api}/api/events/${event.slug}`;

test.describe('Event detail', () => {
  test('renders the event, hosts, community, guests and registration from the API', async ({ page }) => {
    await page.addInitScript(() => {
      const shifts: number[] = [];
      Object.assign(window, { layoutShifts: shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) {
          if (!entry.hadRecentInput) {
            shifts.push(entry.value);
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    await expect(page.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(page.getByText(event.going.summaryText)).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: `Presented by ${event.presentedBy.name}` })).toBeVisible();
    await expect(page.getByRole('heading', { name: /you.re in/i })).toBeVisible();
    await expect(page.getByText(event.registration.confirmationMessage)).toBeVisible();
    await expect(page.getByLabel(`Profile for ${viewer.name}`)).toBeVisible();
    await expect(page.getByRole('img', { name: `${event.title} cover` })).toHaveJSProperty('complete', true);
    await expect(page.getByRole('heading', { name: event.about.heading })).toBeVisible();
    const cls = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const { layoutShifts } = window as Window & typeof globalThis & { layoutShifts: number[] };
      return layoutShifts.reduce((sum, shift) => sum + shift, 0);
    });
    expect(cls).toBeLessThanOrEqual(0.05);
  });

  test('shows the ticket pass, returns focus on Escape, and downloads a valid calendar', async ({ page, request }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Show Ticket QR Code' });
    await trigger.click();
    const ticketDialog = page.getByRole('dialog');
    await expect(ticketDialog.getByRole('heading', { name: ticket.eventTitle })).toBeVisible();
    const qr = ticketDialog.getByRole('img', { name: 'Ticket QR Code' });
    await expect(qr).toHaveAttribute('src', ticket.qrCodeImageUrl);
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByTitle(ticket.attendeeEmail)).toHaveText(ticket.attendeeEmail);
    await page.keyboard.press('Escape');
    await expect(ticketDialog).toBeHidden();
    await expect(trigger).toBeFocused();

    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const [download] = await Promise.all([page.waitForEvent('download'), calendar.click()]);
    expect(download.suggestedFilename()).toBe(`${event.slug}.ics`);
    const response = await request.get('/api/calendar');
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['content-disposition']).toContain('attachment');
    const ics = await response.text();
    expect(ics).toMatch(/^BEGIN:VCALENDAR\r?\nVERSION:2\.0\r?\n/);
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain(`SUMMARY:${event.title}`);
    expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
    expect(ics).toMatch(/END:VEVENT\r?\nEND:VCALENDAR\s*$/);
  });
});

test.describe('Event mutations', () => {
  test.beforeEach(async ({ request }) => {
    expect((await request.post(`${api}/api/reset`)).ok()).toBeTruthy();
  });

  test.afterEach(async ({ request }) => {
    expect((await request.post(`${api}/api/reset`)).ok()).toBeTruthy();
  });

  test('persists both subscription states and every reminder channel', async ({ page, request }) => {
    await page.goto('/');
    const subscribe = page.getByRole('button', { name: 'Subscribe', exact: true });
    await expect(subscribe).toHaveAttribute('aria-pressed', 'true');
    for (const subscribed of [false, true]) {
      await subscribe.click();
      await expect(subscribe).toHaveAttribute('aria-pressed', String(subscribed));
      await expect(subscribe).toBeEnabled();
      const { presentedBy } = await (await request.get(eventApi)).json();
      expect(presentedBy.isSubscribed).toBe(subscribed);
      await page.reload();
      await expect(subscribe).toHaveAttribute('aria-pressed', String(subscribed));
    }

    const reminder = page.getByRole('button', { name: /Get Ready for the Event/ });
    for (const channel of ['SMS', 'None', 'Email']) {
      await reminder.click();
      const dialog = page.getByRole('dialog', { name: 'Reminder Channel' });
      await dialog.getByRole('button', { name: channel, exact: true }).click();
      await expect(dialog).toBeHidden();
      const { registration } = await (await request.get(eventApi)).json();
      expect(registration.readiness.reminderChannel).toBe(channel);
      await page.reload();
      await expect(reminder).toContainText(`Reminder: ${channel}`);
    }
  });

  test('validates and saves invitations, messages, and reports', async ({ page, request }) => {
    await page.goto('/');
    const scenarios = [
      { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite', invalid: 'bad-email', error: 'Please provide a valid email address.', value: 'friend@example.com', success: 'Invitation sent.' },
      { title: 'Contact the Host', label: 'Message', submit: 'Send Message', invalid: '  ', error: 'Message cannot be empty.', value: 'Is the venue accessible?', success: 'Message sent.' },
      { title: 'Report Event', label: 'Reason', submit: 'Submit Report', invalid: '', error: 'Reason cannot be empty.', value: 'The venue listing needs review.', success: 'Report submitted.' },
    ];
    for (const scenario of scenarios) {
      await page.getByRole('button', { name: scenario.title }).click();
      const dialog = page.getByRole('dialog', { name: scenario.title });
      const input = dialog.getByLabel(scenario.label, { exact: true });
      const submit = dialog.getByRole('button', { name: scenario.submit });
      await input.fill(scenario.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(scenario.error);
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await input.fill(scenario.value);
      await submit.click();
      await expect(dialog.getByRole('status')).toHaveText(scenario.success);
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(dialog).toBeHidden();
    }

    const [detail, messages, reports] = await Promise.all(
      ['', '/contact-host', '/report'].map(async (path) => {
        const response = await request.get(eventApi + path);
        expect(response.ok()).toBeTruthy();
        return response.json();
      }),
    );
    expect(detail.registration.invitedEmails).toEqual([scenarios[0].value]);
    expect(messages).toEqual([expect.objectContaining({ message: scenarios[1].value })]);
    expect(reports).toEqual([expect.objectContaining({ reason: scenarios[2].value })]);
  });

  test('requires confirmation to cancel and restores registration and ticket validity', async ({ page, request }) => {
    await page.goto('/');
    const cancel = page.getByRole('button', { name: 'canceling your registration' });
    const dialog = page.getByRole('dialog', { name: 'Cancel Registration?' });
    const qr = page.getByRole('button', { name: 'Show Ticket QR Code' });
    await cancel.click();
    await dialog.getByRole('button', { name: 'Keep Registration' }).click();
    await expect(qr).toBeVisible();
    expect((await (await request.get(eventApi)).json()).registration.status).toBe('going');

    await cancel.click();
    await dialog.getByRole('button', { name: 'Cancel Registration', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
    await expect(qr).toHaveCount(0);
    expect((await (await request.get(`${eventApi}/ticket`)).json()).status).toBe('cancelled');
    const cancelled = await (await request.get(eventApi)).json();
    expect(cancelled.registration.status).toBe('cancelled');
    expect(cancelled.going.totalCount).toBe(event.going.totalCount - 1);

    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(qr).toBeVisible();
    expect((await (await request.get(`${eventApi}/ticket`)).json()).status).toBe('valid');
    expect((await (await request.get(eventApi)).json()).registration.status).toBe('going');
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
  });
});

test.describe('Responsive layout', () => {
  for (const [width, height] of [[1440, 900], [834, 1194], [390, 844]]) {
    test(`fits ${width}×${height} with the appropriate navigation`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const checkOverflow = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      };
      await checkOverflow();
      const desktop = page.getByRole('navigation', { name: 'Main navigation' });
      if (width < 768) {
        await expect(desktop).toBeHidden();
        const menu = page.getByLabel('Navigation menu');
        const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
        await expect(nav).toBeHidden();
        await menu.focus();
        await page.keyboard.press('Enter');
        for (const name of ['Events', 'Calendars', 'Discover']) {
          await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
        }
        await page.keyboard.press('Enter');
        await expect(nav).toBeHidden();

        const order = [
          page.getByRole('img', { name: `${event.title} cover` }),
          page.getByRole('heading', { level: 1 }),
          page.getByRole('heading', { name: /you.re in/i }),
          page.getByRole('heading', { name: event.about.heading }),
          page.getByRole('link', { name: /Presented by/ }),
        ];
        let lastBottom = 0;
        for (const locator of order) {
          const box = (await locator.boundingBox())!;
          expect(box.y).toBeGreaterThanOrEqual(lastBottom);
          lastBottom = box.y + box.height;
        }
        const calendar = (await page.getByRole('link', { name: 'Add to Calendar' }).boundingBox())!;
        const qr = (await page.getByRole('button', { name: 'Show Ticket QR Code' }).boundingBox())!;
        expect(calendar.height).toBeGreaterThanOrEqual(44);
        expect(qr.width).toBeGreaterThanOrEqual(44);
        expect(qr.height).toBeGreaterThanOrEqual(44);
        expect(qr.x - (calendar.x + calendar.width)).toBeGreaterThanOrEqual(8);
      } else {
        await expect(desktop.getByRole('link', { name: 'Calendars' })).toBeVisible();
      }
      await page.getByRole('button', { name: 'Show Ticket QR Code' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await checkOverflow();
    });
  }
});
