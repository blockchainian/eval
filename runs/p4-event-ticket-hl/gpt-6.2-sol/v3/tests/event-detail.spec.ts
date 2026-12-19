import { expect, test, type APIRequestContext } from '@playwright/test';
import { createInitialStoreState } from '../mock-api/fixture';
import { getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const { event, ticket, viewer } = createInitialStoreState();
const mockApiUrl = getMockApiBaseUrl();
const eventApiUrl = `${mockApiUrl}/api/events/${event.slug}`;

async function resetApi(request: APIRequestContext) {
  await expect(await request.post(`${mockApiUrl}/api/reset`)).toBeOK();
}

async function readApi<T>(request: APIRequestContext, url: string): Promise<T> {
  const response = await request.get(url);
  await expect(response).toBeOK();
  return (await response.json()) as T;
}

test.beforeEach(async ({ request, page }) => {
  await resetApi(request);
  expect((await page.goto('/'))?.ok()).toBe(true);
});

test.describe('Event detail', () => {
  test('renders the event, community, attendance and registration from the API', async ({ page }) => {
    await expect(page.getByRole('heading', { name: event.title, level: 1 })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(page.getByText(event.venue.name, { exact: true })).toBeVisible();
    await expect(page.getByText(event.presentedBy.name, { exact: true })).toBeVisible();

    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(page.getByText(new RegExp(`\\b${event.going.totalCount}\\s+Going\\b`, 'i'))).toBeVisible();
    await expect(page.getByText(event.going.summaryText, { exact: true })).toBeVisible();
    await expect(page.getByText("You're In", { exact: true })).toBeVisible();
    await expect(page.getByText(viewer.email, { exact: false }).first()).toBeVisible();
  });

  test('opens the ticket pass and returns keyboard focus on Escape', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'View ticket QR code' });
    await trigger.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: /Ticket QR Code/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(ticket.eventTitle, { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();
    const qr = dialog.getByRole('img', { name: /QR/i });
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute('src', /ticket-qr\.png/);
    await expect.poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('downloads a valid calendar attachment from the app route', async ({ page, request }) => {
    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      calendarLink.click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.ics$/);

    const response = await request.get('/api/calendar');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toMatch(/^text\/calendar\b/);
    expect(response.headers()['content-disposition']).toMatch(/^attachment;.*\.ics/i);
    const contents = await response.text();
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).toString('utf-8')).toBe(contents);

    const lines = contents.trimEnd().split(/\r?\n/);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    expect(lines).toEqual(expect.arrayContaining([
      'VERSION:2.0',
      'BEGIN:VEVENT',
      expect.stringMatching(/^UID:.+/),
      expect.stringMatching(/^DTSTAMP:\d{8}T\d{6}Z$/),
      'DTSTART:20241113T103000Z',
      'DTEND:20241113T123000Z',
      `SUMMARY:${event.title}`,
      expect.stringMatching(/^LOCATION:.*ARC 380/),
      'END:VEVENT',
    ]));
  });
});

test.describe('Event mutations', () => {
  test.afterEach(async ({ request }) => {
    await resetApi(request);
  });

  test('persists subscription and all reminder channels across reloads', async ({ page, request }) => {
    const subscribe = page.getByRole('button', { name: /^Subscrib/i });
    for (const subscribed of [false, true]) {
      await expect(subscribe).toHaveAttribute('aria-pressed', String(!subscribed));
      await subscribe.click();
      await expect(subscribe).toHaveAttribute('aria-pressed', String(subscribed));
      await expect.poll(async () => {
        const detail = await readApi<EventDetail>(request, eventApiUrl);
        return detail.presentedBy.isSubscribed;
      }).toBe(subscribed);
      await page.reload();
      await expect(subscribe).toHaveAttribute('aria-pressed', String(subscribed));
    }

    const readiness = page.getByRole('button', { name: /Get Ready for the Event/i });
    for (const channel of ['SMS', 'None', 'Email']) {
      await readiness.click();
      const dialog = page.getByRole('dialog', { name: /Reminder Channel/i });
      await dialog.getByLabel('Reminder channel').selectOption(channel);
      await dialog.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(async () => {
        const detail = await readApi<EventDetail>(request, eventApiUrl);
        return detail.registration.readiness.reminderChannel;
      }).toBe(channel);
      await page.reload();
      await expect(readiness).toContainText(`Reminder: ${channel}`);
    }
  });

  test('validates invitations and persists accepted email addresses', async ({ page, request }) => {
    await page.getByRole('button', { name: /Invite a Friend/i }).click();
    const dialog = page.getByRole('dialog', { name: /Invite a Friend/i });
    const email = dialog.getByLabel(/Email/i);
    const submit = dialog.locator('button[type="submit"]');
    await email.fill('invalid-email');
    await submit.click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    expect((await readApi<EventDetail>(request, eventApiUrl)).registration.invitedEmails).toEqual([]);

    const address = 'ruby-attendee@example.com';
    await email.fill(address);
    await submit.click();
    await expect(dialog.getByRole('status')).toBeVisible();
    expect((await readApi<EventDetail>(request, eventApiUrl)).registration.invitedEmails).toEqual([address]);
  });

  const submissionCases = [
    {
      name: 'Contact the Host',
      input: 'Message',
      endpoint: 'contact-host',
      nextEntryId: 'msg_2',
      value: 'Is there step-free access to the meetup room?',
    },
    {
      name: 'Report Event',
      input: 'Reason',
      endpoint: 'report',
      nextEntryId: 'rpt_2',
      value: 'The venue details need verification.',
    },
  ];

  for (const { name, input, endpoint, nextEntryId, value } of submissionCases) {
    test(`validates and persists the ${input.toLowerCase()} from ${name}`, async ({ page, request }) => {
      await page.getByRole('button', { name, exact: true }).click();
      const dialog = page.getByRole('dialog', { name });
      const field = dialog.getByLabel(input);
      const submit = dialog.locator('button[type="submit"]');
      await field.fill('   ');
      await submit.click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await field.fill(value);
      await submit.click();
      await expect(dialog.getByRole('status')).toBeVisible();

      // These collections are write-only. The next allocated ID proves precisely
      // one entry was persisted before the probe. The test resets both entries.
      const response = await request.post(`${eventApiUrl}/${endpoint}`, {
        data: { [input.toLowerCase()]: 'Persistence probe from the E2E test.' },
      });
      expect(response.status()).toBe(201);
      expect(await response.json()).toMatchObject({ entry: { id: nextEntryId } });
    });
  }

  test('confirms cancellation before losing the ticket and restores it on registration', async ({ page, request }) => {
    const cancel = page.getByRole('button', { name: /canceling your registration/i });
    const dialog = page.getByRole('dialog', { name: /Cancel Registration/i });
    const qr = page.getByRole('button', { name: 'View ticket QR code' });

    await cancel.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await readApi<EventDetail>(request, eventApiUrl)).registration.status).toBe('going');

    await cancel.click();
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeHidden();
    const restore = page.getByRole('button', { name: 'Register Again' });
    await expect(restore).toBeVisible();
    await expect(qr).toBeHidden();
    expect(await readApi<EventDetail>(request, eventApiUrl)).toMatchObject({
      registration: { status: 'cancelled' },
      going: { totalCount: event.going.totalCount - 1 },
    });
    expect((await readApi<EventTicket>(request, `${eventApiUrl}/ticket`)).status).toBe('cancelled');

    await page.reload();
    await restore.click();
    await expect(qr).toBeVisible();
    await expect(page.getByText("You're In", { exact: true })).toBeVisible();
    expect(await readApi<EventDetail>(request, eventApiUrl)).toMatchObject({
      registration: { status: 'going' },
      going: { totalCount: event.going.totalCount },
    });
    expect((await readApi<EventTicket>(request, `${eventApiUrl}/ticket`)).status).toBe('valid');
  });
});

test.describe('Responsive layout', () => {
  test('fits desktop, tablet and mobile and exposes keyboard-accessible mobile navigation', async ({ page }) => {
    const menu = page.getByRole('button', { name: /Menu/i });
    const mainNav = page.getByRole('navigation', { name: 'Main navigation' });
    for (const [width, height] of [[1440, 900], [834, 1194], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.reload();
      await expect.poll(() => page.evaluate(() => ({
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }))).toEqual({ document: width, body: width });

      if (width < 768) {
        await expect(menu).toBeVisible();
        await expect(mainNav).toBeHidden();
      } else {
        await expect(menu).toBeHidden();
        await expect(mainNav).toBeVisible();
      }

      const layoutShift = await page.evaluate(async () => {
        let total = 0;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!entry.hadRecentInput) {
              total += entry.value;
            }
          }
        });
        observer.observe({ type: 'layout-shift', buffered: true });
        await document.fonts.ready;
        await Promise.all(Array.from(document.images).filter((image) => image.loading !== 'lazy').map((image) => image.decode()));
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        observer.disconnect();
        return total;
      });
      expect(layoutShift).toBeLessThanOrEqual(0.05);
    }

    const landmarks = [
      page.getByRole('img', { name: event.title }),
      page.getByRole('heading', { name: event.title, level: 1 }),
      page.getByText(event.venue.name, { exact: true }),
      page.getByText("You're In", { exact: true }),
      page.getByRole('heading', { name: event.about.heading }),
      page.getByText(event.presentedBy.name, { exact: true }),
    ];
    const positions = await Promise.all(landmarks.map((locator) => {
      return locator.evaluate((element) => element.getBoundingClientRect().top);
    }));
    expect(positions).toEqual([...positions].sort((left, right) => left - right));

    const smallTargets = await page.locator('a[href], button').evaluateAll((controls) =>
      controls.filter((control) => {
        const { width, height } = control.getBoundingClientRect();
        return width > 0 && height > 0 && (width < 44 || height < 44);
      }).map((control) => control.textContent || control.getAttribute('aria-label')),
    );
    expect(smallTargets).toEqual([]);

    await menu.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    const mobileNav = dialog.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(mobileNav.getByRole('link', { name: 'Calendars' })).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: 'Discover' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menu).toBeFocused();
  });
});
