import { expect, test, type APIRequestContext } from '@playwright/test';
import { createInitialStoreState } from '../mock-api/fixture';
import { getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const initial = createInitialStoreState();
const api = `${getMockApiBaseUrl()}/api`;
const eventApi = `${api}/events/${initial.event.slug}`;

async function reset(request: APIRequestContext) {
  await expect(await request.post(`${api}/reset`)).toBeOK();
}

async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventApi);
  await expect(response).toBeOK();
  return response.json();
}

async function readTicket(request: APIRequestContext): Promise<EventTicket> {
  const response = await request.get(`${eventApi}/ticket`);
  await expect(response).toBeOK();
  return response.json();
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test.describe('Event detail', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('binds event, viewer and registration data', async ({ page }) => {
    const { event, viewer } = initial;

    await expect(page.getByRole('heading', { level: 1, name: event.title })).toBeVisible();
    await expect(page.getByText(viewer.clockDisplay)).toBeVisible();
    await expect(page.getByRole('link', { name: `${event.featuredIn.label} ${event.featuredIn.region}` }))
      .toBeVisible();
    for (const text of [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.schedule.startsInLabel,
      event.presentedBy.description,
      event.going.summaryText,
    ]) {
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute(
      'href', event.venue.mapUrl,
    );
    await expect(page.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Featured attendees' }).getByRole('img'))
      .toHaveCount(event.going.featured.length);
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText(event.registration.attendeeEmail, { exact: true })).toBeVisible();

    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
      if (host.socialLinks.x) {
        const socialLink = page.getByRole('link', { name: `${host.name} on X` });
        await expect(socialLink).toHaveAttribute('href', host.socialLinks.x);
        await expect(socialLink).toHaveAttribute('target', '_blank');
      }
    }

    const about = page.locator('#about-event');
    await expect(about.getByRole('heading', { name: event.about.heading })).toBeVisible();
    const segments = event.about.blocks.flatMap((block) => block.segments);
    for (const { text, href } of segments) {
      if (!href) {
        continue;
      }

      const link = about.getByRole('link', { name: text });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  test('opens the ticket pass, restores focus and downloads a calendar event', async ({ page, request }) => {
    const { ticket, event } = initial;
    const trigger = page.getByRole('button', { name: 'Ticket QR Code' });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Ticket QR Code' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(ticket.eventTitle, { exact: true })).toBeVisible();
    for (const text of ['Name', ticket.attendeeName, 'Email', ticket.attendeeEmail]) {
      await expect(dialog.getByText(text, { exact: true })).toBeVisible();
    }
    const qr = dialog.getByRole('img');
    await expect(qr).toBeVisible();
    await expect(qr).toHaveJSProperty('complete', true);
    expect(await qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const qrSrc = await qr.getAttribute('src');
    expect(decodeURIComponent(qrSrc ?? '')).toContain(ticket.qrCodeImageUrl);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    const calendar = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendar).toHaveAttribute('href', '/api/calendar');
    const [download] = await Promise.all([page.waitForEvent('download'), calendar.click()]);
    expect(download.suggestedFilename()).toBe(`${event.slug}.ics`);
    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toMatch(/^text\/calendar\b/);
    const lines = (await response.text()).trimEnd().split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    expect(lines).toEqual(expect.arrayContaining([
      'VERSION:2.0', 'BEGIN:VEVENT', 'END:VEVENT', `SUMMARY:${event.title}`,
      expect.stringMatching(/^UID:.+/),
      expect.stringMatching(/^DTSTART:\d{8}T\d{6}Z$/),
      expect.stringMatching(/^DTEND:\d{8}T\d{6}Z$/),
    ]));
  });
});

test.describe('Event mutations', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await reset(request);
  });

  test('toggles community subscription and persists across reloads', async ({ page, request }) => {
    const toggle = page.getByRole('button', { name: /^Subscribe[d]?$/ });
    for (const subscribed of [false, true]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed)
        .toBe(subscribed);
      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
    }
  });

  test('changes reminder preference and retains the chosen channel', async ({ page, request }) => {
    const { readiness } = initial.event.registration;
    const trigger = page.getByRole('button', { name: new RegExp(readiness.title) });

    for (const channel of ['SMS', 'None', 'Email']) {
      await trigger.click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Reminder channel').selectOption(channel);
      await dialog.getByRole('button', { name: 'Save Reminder' }).click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toContainText(`Reminder: ${channel}`);
      expect((await readEvent(request)).registration.readiness.reminderChannel).toBe(channel);
      await page.reload();
      await expect(trigger).toContainText(`Reminder: ${channel}`);
    }
  });

  const formCases = [
    {
      trigger: 'Invite a Friend', label: 'Email', submit: 'Send Invite',
      invalid: 'invalid-email', valid: 'guest@example.com', expectedError: /valid email/i,
      verify: async (request: APIRequestContext, email: string) => {
        expect((await readEvent(request)).registration.invitedEmails).toEqual([email]);
      },
    },
    {
      trigger: 'Contact the Host', label: 'Message', submit: 'Send Message',
      invalid: '   ', valid: 'Is there step-free access?', expectedError: /message.*empty|required|enter.*message/i,
      verify: async (request: APIRequestContext) => {
        // The API exposes a sequence ID on writes but no read endpoint for messages.
        const response = await request.post(`${eventApi}/contact-host`, {
          data: { message: 'Persistence check' },
        });
        await expect(response).toBeOK();
        expect((await response.json()).entry.id).toBe('msg_2');
      },
    },
    {
      trigger: 'Report Event', label: 'Reason', submit: 'Submit Report',
      invalid: '   ', valid: 'Please review the event details.', expectedError: /reason.*empty|required|enter.*reason/i,
      verify: async (request: APIRequestContext) => {
        const response = await request.post(`${eventApi}/report`, {
          data: { reason: 'Persistence check' },
        });
        await expect(response).toBeOK();
        expect((await response.json()).entry.id).toBe('rpt_2');
      },
    },
  ];

  for (const scenario of formCases) {
    test(`${scenario.trigger} validates input and persists successful submissions`, async ({ page, request }) => {
      await page.getByRole('button', { name: scenario.trigger, exact: true }).click();
      const dialog = page.getByRole('dialog');
      const input = dialog.getByLabel(scenario.label, { exact: true });
      const submit = dialog.getByRole('button', { name: scenario.submit });

      await input.fill(scenario.invalid);
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(scenario.expectedError);
      await input.fill(scenario.valid);
      await submit.click();
      await expect(page.getByRole('status').filter({
        hasText: /sent|submitted|received/i,
      })).toBeVisible();
      await scenario.verify(request, scenario.valid);
    });
  }

  test('confirms cancellation and restores registration and ticket', async ({ page, request }) => {
    const { going } = initial.event;
    const trigger = page.getByRole('button', { name: 'canceling your registration' });
    await trigger.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await trigger.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel Registration' }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: `${going.totalCount - 1} Going` })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await readTicket(request)).status).toBe('cancelled');

    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${going.totalCount} Going` })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await readTicket(request)).status).toBe('valid');
  });
});

test.describe('Responsive layout', () => {
  for (const { label, width, height } of [
    { label: 'desktop', width: 1440, height: 900 },
    { label: 'tablet', width: 834, height: 1194 },
    { label: 'mobile', width: 390, height: 844 },
  ]) {
    test(`${label} fits the viewport and adapts the navigation`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
      const layoutShift = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

        const observer = new PerformanceObserver(() => {});
        observer.observe({ type: 'layout-shift', buffered: true });
        const shifts = observer.takeRecords() as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>;
        observer.disconnect();
        return shifts.filter((entry) => !entry.hadRecentInput).reduce((sum, entry) => sum + entry.value, 0);
      });
      expect(layoutShift).toBeLessThanOrEqual(0.05);

      if (label === 'desktop') {
        await expect(page.getByRole('region', { name: "You're In" })).toBeInViewport({ ratio: 1 });
      }

      const calendarNav = page.getByRole('link', { name: 'Calendars', exact: true });
      if (label === 'mobile') {
        const menu = page.getByRole('button', { name: /menu/i });
        const navigation = page.getByRole('menu', { name: 'Navigation' });
        await expect(calendarNav).toBeHidden();
        await menu.focus();
        await menu.press('Enter');
        await expect(navigation.getByRole('menuitem', { name: 'Calendars' })).toBeVisible();
        await expect(navigation.getByRole('menuitem', { name: 'Discover' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(navigation).toBeHidden();
        await expect(menu).toBeFocused();

        const ticket = await page.getByRole('button', { name: 'Ticket QR Code' }).boundingBox();
        expect(ticket?.width).toBeGreaterThanOrEqual(44);
        expect(ticket?.height).toBeGreaterThanOrEqual(44);

        const order = [
          page.getByRole('heading', { level: 1 }),
          page.getByRole('heading', { name: "You're In" }),
          page.getByRole('heading', { name: initial.event.about.heading }),
          page.getByText('Presented by', { exact: true }),
          page.getByRole('heading', { name: 'Hosted By' }),
          page.getByRole('heading', { name: `${initial.event.going.totalCount} Going` }),
          page.getByRole('button', { name: 'Contact the Host' }),
        ];
        const tops = await Promise.all(order.map(async (locator) => (await locator.boundingBox())!.y));
        expect(tops).toEqual(tops.toSorted((a, b) => a - b));
      } else {
        await expect(calendarNav).toBeVisible();
      }
    });
  }
});
