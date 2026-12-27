import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { EventDetail, EventTicket } from '@/types/event';

const MOCK_API_URL = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const EVENT_API_URL = `${MOCK_API_URL}/api/events/ruby-sg-november-meetup`;
const MOBILE_VIEWPORT = { width: 390, height: 844 };
const GOING_HEADING = /^You[’']re In$/;

test.beforeEach(async ({ request }) => {
  await resetMockApi(request);
});

test.afterAll(async ({ request }) => {
  await resetMockApi(request);
});

test.describe('Initial render', () => {
  test('shows the event content returned by the API', async ({ page, request }) => {
    const event = await fetchEvent(request);

    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: event.title })).toBeVisible();
    await expect(page.getByRole('heading', { name: GOING_HEADING })).toBeVisible();

    const expectedTexts = [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.venue.name,
      event.presentedBy.name,
      ...event.hostedBy.map((host) => host.name),
      `${event.going.totalCount} Going`,
      event.going.summaryText,
    ];
    for (const expectedText of expectedTexts) {
      await expect(page.getByText(expectedText, { exact: true })).toBeVisible();
    }
  });
});

test.describe('Ticket and calendar', () => {
  test('shows the ticket pass and closes it with Escape', async ({ page, request }) => {
    const ticketResponse = await request.get(`${EVENT_API_URL}/ticket`);
    const ticket = (await ticketResponse.json()) as EventTicket;
    await openEventPage(page);

    await page.getByRole('button', { name: 'Show ticket QR code' }).click();

    const ticketDialog = page.getByRole('dialog', { name: ticket.eventTitle });
    const qrImage = ticketDialog.getByRole('img', {
      name: `Ticket QR code for ${ticket.attendeeName}`,
    });
    await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();
    await expect(qrImage).toBeVisible();
    await expect
      .poll(() => qrImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });

  test('serves and downloads the calendar file', async ({ page, request }) => {
    const event = await fetchEvent(request);
    await page.goto('/');

    const calendarResponse = await request.get('/api/calendar');
    const calendarText = await calendarResponse.text();

    expect(calendarResponse.status()).toBe(200);
    expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
    expect(calendarText).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
    expect(calendarText).toContain(`SUMMARY:${event.title}\r\n`);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Add to Calendar' }).click();
    const calendarDownload = await downloadPromise;

    expect(calendarDownload.suggestedFilename()).toMatch(/\.ics$/);
  });
});

test.describe('Community subscription', () => {
  test('persists the toggled subscription', async ({ page, request }) => {
    const { presentedBy } = await fetchEvent(request);
    const subscribeButton = page.getByRole('button', {
      name: `Subscribe to ${presentedBy.name}`,
    });
    await openEventPage(page);
    await expect(subscribeButton).toHaveAttribute('aria-pressed', String(presentedBy.isSubscribed));

    await subscribeButton.click();

    const expectedPressed = String(!presentedBy.isSubscribed);
    await expect(subscribeButton).toHaveAttribute('aria-pressed', expectedPressed);
    // The UI updates optimistically, so wait for the write before reloading.
    await expect
      .poll(async () => {
        const updatedEvent = await fetchEvent(request);
        return updatedEvent.presentedBy.isSubscribed;
      })
      .toBe(!presentedBy.isSubscribed);

    await page.reload();

    await expect(subscribeButton).toHaveAttribute('aria-pressed', expectedPressed);
  });
});

test.describe('Registration', () => {
  test('persists the selected reminder channel', async ({ page, request }) => {
    const readinessButton = page.getByRole('button', { name: 'Get Ready for the Event' });
    const reminderDialog = page.getByRole('dialog', { name: 'Event Reminder' });
    await openEventPage(page);

    await readinessButton.click();
    await expect(reminderDialog.getByRole('radio', { name: 'Email' })).toBeChecked();
    await reminderDialog.getByRole('radio', { name: 'SMS' }).check();
    await reminderDialog.getByRole('button', { name: 'Save Reminder' }).click();

    await expect(reminderDialog).toBeHidden();
    await expect(readinessButton).toContainText('Reminder: SMS');
    // The UI updates optimistically, so wait for the write before reloading.
    await expect
      .poll(async () => {
        const updatedEvent = await fetchEvent(request);
        return updatedEvent.registration.readiness.reminderChannel;
      })
      .toBe('SMS');

    await page.reload();

    await expect(readinessButton).toContainText('Reminder: SMS');
  });

  test('rejects an invalid email and then invites a friend', async ({ page, request }) => {
    const friendEmail = 'friend@example.com';
    const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const emailInput = inviteDialog.getByRole('textbox', { name: "Friend's email" });
    const sendButton = inviteDialog.getByRole('button', { name: 'Send Invite' });
    await openEventPage(page);
    await page.getByRole('button', { name: 'Invite a Friend' }).click();

    await emailInput.fill('not-an-email');
    await sendButton.click();

    await expect(inviteDialog.getByRole('alert')).toHaveText(
      'Please provide a valid email address.',
    );

    await emailInput.fill(friendEmail);
    await sendButton.click();

    await expect(inviteDialog.getByRole('status')).toHaveText(`Invite sent to ${friendEmail}.`);
    const updatedEvent = await fetchEvent(request);
    expect(updatedEvent.registration.invitedEmails).toEqual([friendEmail]);
  });

  test('cancels after confirmation and registers again', async ({ page, request }) => {
    const initialEvent = await fetchEvent(request);
    const cancelledHeading = page.getByRole('heading', { name: 'Registration Cancelled' });
    const goingHeading = page.getByRole('heading', { name: GOING_HEADING });
    await openEventPage(page);

    await page.getByRole('button', { name: 'canceling your registration' }).click();
    const cancelDialog = page.getByRole('dialog', { name: 'Cancel Registration?' });
    await cancelDialog.getByRole('button', { name: 'Cancel Registration' }).click();

    await expect(cancelledHeading).toBeVisible();
    const cancelledEvent = await fetchEvent(request);
    expect(cancelledEvent.registration.status).toBe('cancelled');

    await openEventPage(page);
    await expect(cancelledHeading).toBeVisible();
    await expect(
      page.getByText(`${cancelledEvent.going.totalCount} Going`, { exact: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Register Again' }).click();

    await expect(goingHeading).toBeVisible();
    const restoredEvent = await fetchEvent(request);
    expect(restoredEvent.registration.status).toBe('going');
    expect(restoredEvent.going.totalCount).toBe(initialEvent.going.totalCount);

    await page.reload();

    await expect(goingHeading).toBeVisible();
  });
});

test.describe('Event links', () => {
  test('rejects an empty message and then contacts the host', async ({ page, request }) => {
    const contactDialog = page.getByRole('dialog', { name: 'Contact the Host' });
    const sendButton = contactDialog.getByRole('button', { name: 'Send Message' });
    await openEventPage(page);
    await page.getByRole('button', { name: 'Contact the Host' }).click();

    await sendButton.click();

    await expect(contactDialog.getByRole('alert')).toHaveText('Message cannot be empty.');

    await contactDialog.getByRole('textbox', { name: 'Message' }).fill('Is parking available?');
    await sendButton.click();

    await expect(contactDialog.getByRole('status')).toHaveText('Message sent to the host.');
    // Messages have no read endpoint; the next sequential id proves exactly one was stored.
    const nextEntryId = await createEntry(request, 'contact-host', { message: 'Probe' });
    expect(nextEntryId).toBe('msg_2');
  });

  test('rejects an empty reason and then reports the event', async ({ page, request }) => {
    const reportDialog = page.getByRole('dialog', { name: 'Report Event' });
    const submitButton = reportDialog.getByRole('button', { name: 'Submit Report' });
    await openEventPage(page);
    await page.getByRole('button', { name: 'Report Event' }).click();

    await submitButton.click();

    await expect(reportDialog.getByRole('alert')).toHaveText('Reason cannot be empty.');

    await reportDialog.getByRole('textbox', { name: 'Reason' }).fill('Misleading venue');
    await submitButton.click();

    await expect(reportDialog.getByRole('status')).toHaveText('Report submitted.');
    // Reports have no read endpoint; the next sequential id proves exactly one was stored.
    const nextEntryId = await createEntry(request, 'report', { reason: 'Probe' });
    expect(nextEntryId).toBe('rpt_2');
  });
});

test.describe('Responsive layout', () => {
  const layoutViewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', ...MOBILE_VIEWPORT },
  ];

  for (const { name, width, height } of layoutViewports) {
    test(`has no horizontal overflow on ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);

      expect(contentWidth).toBeLessThanOrEqual(width);
    });
  }

  test.describe('Mobile', () => {
    test.use({ viewport: MOBILE_VIEWPORT });

    test('collapses secondary navigation into a menu', async ({ page }) => {
      await openEventPage(page);
      await expect(page.getByRole('link', { name: 'Events', exact: true })).toBeHidden();

      await page.getByRole('button', { name: 'Open menu' }).click();

      const menuDialog = page.getByRole('dialog', { name: 'Menu' });
      const menuNavigation = menuDialog.getByRole('navigation');
      for (const linkName of ['Events', 'Calendars', 'Discover']) {
        await expect(menuNavigation.getByRole('link', { name: linkName })).toBeVisible();
      }
      await expect(menuDialog.getByText('Create Event')).toBeVisible();
    });

    test('gives every control a 44px tap target', async ({ page }) => {
      await page.goto('/');
      const visibleControls = page.locator('a, button').filter({ visible: true });
      await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();

      const undersizedControls = await visibleControls.evaluateAll((controls) =>
        controls
          .map((control) => {
            const { width, height } = control.getBoundingClientRect();
            const label = control.getAttribute('aria-label') ?? control.textContent;
            return { label, width, height };
          })
          .filter(({ width, height }) => width < 44 || height < 44),
      );

      expect(undersizedControls).toEqual([]);
    });
  });
});

async function resetMockApi(request: APIRequestContext): Promise<void> {
  const resetResponse = await request.post(`${MOCK_API_URL}/api/reset`);
  expect(resetResponse.ok()).toBe(true);
}

async function fetchEvent(request: APIRequestContext): Promise<EventDetail> {
  const eventResponse = await request.get(EVENT_API_URL);
  return (await eventResponse.json()) as EventDetail;
}

/** Posts an entry straight to the mock API and returns the id it was assigned. */
async function createEntry(
  request: APIRequestContext,
  path: 'contact-host' | 'report',
  body: Record<string, string>,
): Promise<string> {
  const entryResponse = await request.post(`${EVENT_API_URL}/${path}`, { data: body });
  const { entry } = (await entryResponse.json()) as { entry: { id: string } };
  return entry.id;
}

/** Opens the event page and waits until React has hydrated every button, so no click is lost. */
async function openEventPage(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const buttons = [...document.querySelectorAll('button')];
    return (
      buttons.length > 0 &&
      buttons.every((button) =>
        Object.keys(button).some((key) => key.startsWith('__reactProps$')),
      )
    );
  });
}
