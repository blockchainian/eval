import { expect, test } from '@playwright/test';
import { initial, resetStore } from './event-api';

type LayoutShift = PerformanceEntry & { hadRecentInput: boolean; value: number };
type MeasuredWindow = Window & { getInitialLayoutShift?: () => number };

test.beforeEach(async ({ request }) => {
  await resetStore(request);
});

test.describe('Event details', () => {
  test('renders the current event, community, guests, and registration', async ({ page }) => {
    const { event, viewer } = initial;

    const response = await page.goto('/');
    expect(response?.ok()).toBe(true);
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { name: event.title, level: 1 })).toBeVisible();
    await expect(main.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(main.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(main.getByText(event.schedule.startsInLabel, { exact: true })).toBeVisible();
    await expect(main.getByRole('link', { name: new RegExp(event.venue.name) })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(main.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    await expect(main.getByText(event.presentedBy.description, { exact: true })).toBeVisible();
    await expect(main.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(main.getByText(event.going.summaryText, { exact: true })).toBeVisible();
    await expect(page.getByText(viewer.clockDisplay, { exact: true })).toBeVisible();

    for (const host of event.hostedBy) {
      await expect(main.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(main.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(main.getByText(event.registration.confirmationMessage, { exact: true })).toBeVisible();
    await expect(main.getByRole('heading', { name: event.about.heading })).toBeVisible();
    const aboutLink = main.getByRole('link', { name: 'The One Person Framework' });
    await expect(aboutLink).toHaveAttribute('target', '_blank');
    await expect(aboutLink).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

test.describe('Ticket and calendar', () => {
  test('shows the QR pass and returns focus to its trigger on Escape', async ({ page }) => {
    const { ticket } = initial;
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /ticket qr code/i });
    await trigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const qr = dialog.getByRole('img', { name: /qr/i });
    await expect(qr).toBeVisible();
    await expect(qr).toHaveJSProperty('complete', true);
    expect(await qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(dialog.getByText(ticket.eventTitle, { exact: true })).toBeVisible();
    await expect(dialog.getByText('Name', { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(dialog.getByText('Email', { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads the event from the calendar route as an ICS file', async ({ page, request }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(link).toHaveAttribute('href', '/api/calendar');

    const downloaded = page.waitForEvent('download');
    await link.click();
    expect((await downloaded).suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['content-disposition']).toMatch(/^attachment;.*\.ics/i);
    const lines = (await response.text()).trimEnd().split('\r\n');
    expect(lines.at(0)).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    expect(lines).toEqual(expect.arrayContaining([
      'VERSION:2.0',
      'BEGIN:VEVENT',
      expect.stringMatching(/^UID:.+/),
      expect.stringMatching(/^DTSTART:\d{8}T\d{6}Z$/),
      expect.stringMatching(/^DTEND:\d{8}T\d{6}Z$/),
      `SUMMARY:${initial.event.title}`,
      'END:VEVENT',
    ]));
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 834, height: 1194 },
    { width: 390, height: 844 },
  ]) {
    test(`fits the viewport at ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        const shifts: LayoutShift[] = [];
        const observer = new PerformanceObserver((list) => shifts.push(...list.getEntries() as LayoutShift[]));
        observer.observe({ type: 'layout-shift', buffered: true });
        (window as MeasuredWindow).getInitialLayoutShift = () => {
          shifts.push(...observer.takeRecords() as LayoutShift[]);
          return shifts.filter((shift) => !shift.hadRecentInput).reduce((sum, shift) => sum + shift.value, 0);
        };
      });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: initial.event.title, level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

      const layoutShift = await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].filter((image) => image.loading !== 'lazy').map((image) => image.decode()));
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        return (window as MeasuredWindow).getInitialLayoutShift?.();
      });
      expect(layoutShift).toBeLessThanOrEqual(0.05);

      if (viewport.width >= 1024) {
        const registration = page.getByRole('heading', { name: "You're In" });
        await expect(registration).toBeInViewport();
        await expect(page.getByRole('button', { name: /get ready for the event/i })).toBeInViewport();
      }
    });
  }

  test('orders mobile content around registration and exposes secondary navigation in a menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const ordered = [
      page.getByRole('main').locator('img').first(),
      page.getByRole('heading', { name: initial.event.title, level: 1 }),
      page.getByRole('heading', { name: "You're In" }),
      page.getByRole('heading', { name: initial.event.about.heading }),
      page.getByText(initial.event.presentedBy.name, { exact: true }),
      page.getByRole('heading', { name: 'Hosted By' }),
      page.getByRole('heading', { name: `${initial.event.going.totalCount} Going` }),
      page.getByText('Contact the Host', { exact: true }),
    ];

    let previousY = -1;
    for (const element of ordered) {
      await expect(element).toBeVisible();
      const y = await element.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
      expect(y).toBeGreaterThan(previousY);
      previousY = y;
    }

    const menu = page.getByRole('button', { name: 'Open navigation menu' });
    const calendars = page.getByRole('link', { name: 'Calendars', exact: true });
    const discover = page.getByRole('link', { name: 'Discover', exact: true });
    await expect(menu).toBeVisible();
    await expect(calendars).toBeHidden();
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(calendars).toBeVisible();
    await expect(discover).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(calendars).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test('provides spaced mobile tap targets for ticket actions', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const actions = [
      page.getByRole('link', { name: 'Add to Calendar' }),
      page.getByRole('button', { name: /ticket qr code/i }),
      page.getByLabel(/apple wallet/i),
      page.getByRole('button', { name: 'Invite a Friend' }),
    ];
    const boxes = await Promise.all(actions.map((action) => action.evaluate((element) => {
      const { top, right, bottom, left, width, height } = element.getBoundingClientRect();
      return { top, right, bottom, left, width, height };
    })));

    for (const [index, box] of boxes.entries()) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);

      for (const other of boxes.slice(index + 1)) {
        const horizontalGap = Math.max(other.left - box.right, box.left - other.right, 0);
        const verticalGap = Math.max(other.top - box.bottom, box.top - other.bottom, 0);
        expect(Math.hypot(horizontalGap, verticalGap)).toBeGreaterThanOrEqual(8);
      }
    }
  });
});
