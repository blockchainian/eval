import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { EventDetail } from '@/types/event';

const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const confirmedHeadingName = 'You\u2019re In';
const secondaryLinkNames = ['Events', 'Calendars', 'Discover'];

test.beforeEach(async ({ page, request }) => {
  const resetResponse = await request.post(`${mockApiUrl}/api/reset`);
  expect(resetResponse.ok()).toBe(true);

  await page.goto('/');
  await waitForHydration(page);
});

test.describe('Event details', () => {
  test('renders the event, community, hosts, and attendee count', async ({ page }) => {
    const eventTitle = page.getByRole('heading', { level: 1 });
    await expect(eventTitle).toHaveText('Ruby SG November Meetup');

    const eventTexts = [
      'Wednesday, November 13',
      '6:30 PM - 8:30 PM GMT+8',
      'ARC 380',
      'RubySG Meetups',
      'Ted Johansson',
      'Onur Ozer',
      '37 Going',
    ];
    for (const eventText of eventTexts) {
      const visibleMatches = page.getByText(eventText, { exact: true }).filter({ visible: true });
      await expect(visibleMatches.first()).toBeVisible();
    }
  });

  test('shows the confirmed registration', async ({ page }) => {
    await expect(page.getByRole('heading', { name: confirmedHeadingName })).toBeVisible();
  });
});

test.describe('Ticket', () => {
  test('shows the QR code with attendee details and closes with Escape', async ({ page }) => {
    await page.getByRole('button', { name: 'Show ticket QR code' }).click();

    const ticketDialog = page.getByRole('dialog');
    const qrCodeImage = ticketDialog.getByRole('img', { name: 'Ticket QR code' });
    await expect(qrCodeImage).toBeVisible();
    await expect(qrCodeImage).not.toHaveJSProperty('naturalWidth', 0);
    await expect(ticketDialog).toContainText('Ruby SG November Meetup');
    await expect(ticketDialog).toContainText('Alex Smith');
    await expect(ticketDialog).toContainText('alexsmith.mobbin+1@gmail.com');

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });

  test('downloads the event as an .ics file', async ({ page }) => {
    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await page.request.get('/api/calendar');
    const calendarText = await calendarResponse.text();

    expect(calendarResponse.status()).toBe(200);
    expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
    expect(calendarText).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
    expect(calendarText).toContain('SUMMARY:Ruby SG November Meetup');
  });
});

test.describe('Community subscription', () => {
  test('persists unsubscribing', async ({ page, request }) => {
    const subscribeToggle = page.getByRole('button', { name: 'Subscribe to RubySG Meetups' });
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'true');

    await subscribeToggle.click();

    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');

    // The toggle updates optimistically, so wait for the write before reloading.
    await expect
      .poll(async () => {
        const storedEvent = await fetchStoredEvent(request);
        return storedEvent.presentedBy.isSubscribed;
      })
      .toBe(false);
    await page.reload();

    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Event reminder', () => {
  test('persists the selected channel', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Get Ready for the Event' }).click();

    const reminderDialog = page.getByRole('dialog');
    await reminderDialog.getByRole('radio', { name: 'SMS' }).check();
    await reminderDialog.getByRole('button', { name: 'Save reminder' }).click();

    const reminderSummary = page.getByText('Profile Complete · Reminder: SMS');
    await expect(reminderSummary).toBeVisible();

    // The summary updates optimistically, so wait for the write before reloading.
    await expect
      .poll(async () => {
        const storedEvent = await fetchStoredEvent(request);
        return storedEvent.registration.readiness.reminderChannel;
      })
      .toBe('SMS');
    await page.reload();

    await expect(reminderSummary).toBeVisible();
  });
});

test.describe('Friend invitation', () => {
  test('stores the invited email', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();

    const inviteDialog = page.getByRole('dialog');
    await inviteDialog.getByLabel("Friend's email").fill('friend@example.com');
    await inviteDialog.getByRole('button', { name: 'Send invite' }).click();

    await expect(inviteDialog.getByRole('status')).toHaveText('Invitation sent.');

    const storedEvent = await fetchStoredEvent(request);
    expect(storedEvent.registration.invitedEmails).toEqual(['friend@example.com']);
  });

  test('rejects an invalid email', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();

    const inviteDialog = page.getByRole('dialog');
    await inviteDialog.getByLabel("Friend's email").fill('not-an-email');
    await inviteDialog.getByRole('button', { name: 'Send invite' }).click();

    await expect(inviteDialog.getByRole('alert')).toBeVisible();

    const storedEvent = await fetchStoredEvent(request);
    expect(storedEvent.registration.invitedEmails).toEqual([]);
  });
});

test.describe('Host contact', () => {
  test('sends a message', async ({ page }) => {
    await page.getByRole('button', { name: 'Contact the Host' }).click();

    const contactDialog = page.getByRole('dialog');
    await contactDialog.getByLabel('Message').fill('Is there parking nearby?');
    await contactDialog.getByRole('button', { name: 'Send message' }).click();

    await expect(contactDialog.getByRole('status')).toHaveText('Message sent to the host.');
  });

  test('rejects an empty message', async ({ page }) => {
    await page.getByRole('button', { name: 'Contact the Host' }).click();

    const contactDialog = page.getByRole('dialog');
    await contactDialog.getByRole('button', { name: 'Send message' }).click();

    await expect(contactDialog.getByRole('alert')).toBeVisible();
  });
});

test.describe('Event report', () => {
  test('submits a reason', async ({ page }) => {
    await page.getByRole('button', { name: 'Report Event' }).click();

    const reportDialog = page.getByRole('dialog');
    await reportDialog.getByLabel('Reason').fill('The venue address is wrong.');
    await reportDialog.getByRole('button', { name: 'Submit report' }).click();

    await expect(reportDialog.getByRole('status')).toHaveText('Report submitted.');
  });

  test('rejects an empty reason', async ({ page }) => {
    await page.getByRole('button', { name: 'Report Event' }).click();

    const reportDialog = page.getByRole('dialog');
    await reportDialog.getByRole('button', { name: 'Submit report' }).click();

    await expect(reportDialog.getByRole('alert')).toBeVisible();
  });
});

test.describe('Registration cancellation', () => {
  test('keeps the registration when the confirmation is declined', async ({ page, request }) => {
    await page.getByRole('button', { name: 'canceling your registration' }).click();

    const cancellationDialog = page.getByRole('dialog');
    await cancellationDialog.getByRole('button', { name: 'Keep my spot' }).click();

    await expect(cancellationDialog).toBeHidden();
    await expect(page.getByRole('heading', { name: confirmedHeadingName })).toBeVisible();

    const storedEvent = await fetchStoredEvent(request);
    expect(storedEvent.registration.status).toBe('going');
  });

  test('persists the cancellation', async ({ page }) => {
    await cancelRegistration(page);

    await page.reload();

    await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
    await expect(page.getByText('36 Going', { exact: true })).toBeVisible();
  });

  test('persists registering again', async ({ page }) => {
    await cancelRegistration(page);

    await page.getByRole('button', { name: 'Register Again' }).click();

    const confirmedHeading = page.getByRole('heading', { name: confirmedHeadingName });
    await expect(confirmedHeading).toBeVisible();

    await page.reload();

    await expect(confirmedHeading).toBeVisible();
    await expect(page.getByText('37 Going', { exact: true })).toBeVisible();
  });
});

test.describe('Responsive layout', () => {
  const layoutViewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const { name, width, height } of layoutViewports) {
    test(`has no horizontal overflow on ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });

      const overflowWidth = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });

      expect(overflowWidth).toBeLessThanOrEqual(0);
    });
  }

  test('shows the secondary links in the desktop header', async ({ page }) => {
    const pageHeader = page.getByRole('banner');

    for (const linkName of secondaryLinkNames) {
      await expect(pageHeader.getByRole('link', { name: linkName, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeHidden();
  });

  test('collapses the secondary links into a menu on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    const menuButton = page.getByRole('button', { name: 'Open menu' });
    const secondaryNavigation = page.getByRole('navigation', { name: 'Secondary' });
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(secondaryNavigation).toBeHidden();

    await menuButton.click();

    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    for (const linkName of secondaryLinkNames) {
      const secondaryLink = secondaryNavigation.getByRole('link', { name: linkName, exact: true });
      await expect(secondaryLink).toBeVisible();
    }

    await page.keyboard.press('Escape');

    await expect(secondaryNavigation).toBeHidden();
  });
});

// Clicks made before React hydrates the server-rendered buttons would be lost.
async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const buttons = [...document.querySelectorAll('main button, header button')];
    return (
      buttons.length > 0 &&
      buttons.every((button) => Object.keys(button).some((key) => key.startsWith('__reactProps')))
    );
  });
}

async function fetchStoredEvent(request: APIRequestContext): Promise<EventDetail> {
  const eventResponse = await request.get(`${mockApiUrl}/api/events/ruby-sg-november-meetup`);
  return eventResponse.json();
}

async function cancelRegistration(page: Page) {
  await page.getByRole('button', { name: 'canceling your registration' }).click();

  const cancellationDialog = page.getByRole('dialog');
  await cancellationDialog.getByRole('button', { name: 'Cancel registration' }).click();

  await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
}
