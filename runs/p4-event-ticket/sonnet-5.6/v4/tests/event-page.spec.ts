import { expect, test, type Locator, type Page } from '@playwright/test';
import { createInitialStoreState } from '../mock-api/fixture';

// The initial mock state doubles as the expected content and the default state to restore.
const { event: defaultEvent, ticket: defaultTicket } = createInitialStoreState();
const { presentedBy, registration, schedule, venue, going } = defaultEvent;
const { readiness } = registration;

test.beforeEach(async ({ page }) => {
  await openEventPage(page);
  await restoreDefaultState(page);
});

test.describe('Event page', () => {
  test('renders the API-backed event content', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: defaultEvent.title })).toBeVisible();

    const expectedTexts = [
      schedule.displayDate,
      schedule.displayTimeRange,
      venue.name,
      `${going.totalCount} Going`,
      going.summaryText,
      presentedBy.name,
      ...defaultEvent.hostedBy.map((host) => host.name),
    ];
    for (const expectedText of expectedTexts) {
      await expect(findVisibleText(page, expectedText)).toBeVisible();
    }

    await expect(page.getByText(/You.re In/)).toBeVisible();
  });
});

test.describe('Ticket pass and calendar', () => {
  test('shows the QR ticket and closes it with Escape', async ({ page }) => {
    await page.getByRole('button', { name: 'Show ticket QR code' }).click();

    const ticketDialog = page.getByRole('dialog', { name: defaultTicket.eventTitle });
    const qrImage = ticketDialog.getByRole('img', {
      name: `Ticket QR code for ${defaultTicket.attendeeName}`,
    });
    await expect(qrImage).toBeVisible();
    await expect
      .poll(() => qrImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect(ticketDialog.getByText(defaultTicket.attendeeName, { exact: true })).toBeVisible();
    await expect(ticketDialog.getByText(defaultTicket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });

  test('serves the calendar file behind Add to Calendar', async ({ page, request }) => {
    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await request.get('/api/calendar');

    expect(calendarResponse.status()).toBe(200);
    expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
    expect(calendarResponse.headers()['content-disposition']).toContain('attachment');
    const calendarText = await calendarResponse.text();
    expect(calendarText).toContain('BEGIN:VCALENDAR');
    expect(calendarText).toContain(`SUMMARY:${defaultEvent.title}`);
    expect(calendarText).toContain('END:VCALENDAR');
  });
});

test.describe('Community subscription', () => {
  test('persists the toggled subscription', async ({ page }) => {
    const subscribeToggle = page.getByRole('button', { name: `Subscribe to ${presentedBy.name}` });

    await runServerAction(page, () => subscribeToggle.click());
    await openEventPage(page);

    await expect(subscribeToggle).toHaveAttribute('aria-pressed', String(!presentedBy.isSubscribed));

    await restoreDefaultState(page);
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', String(presentedBy.isSubscribed));
  });
});

test.describe('Registration', () => {
  test('persists the selected reminder channel', async ({ page }) => {
    const updatedSummary = readiness.summary.replace(readiness.reminderChannel, 'SMS');

    await selectReminderChannel(page, 'SMS');
    await openEventPage(page);

    await expect(page.getByText(updatedSummary)).toBeVisible();

    await restoreDefaultState(page);
    await expect(page.getByText(readiness.summary)).toBeVisible();
  });

  test('cancels after confirmation and registers again', async ({ page }) => {
    const cancelTrigger = page.getByRole('button', { name: 'canceling your registration' });
    const canceledHeading = page.getByRole('heading', { name: 'Registration Canceled' });

    // Backing out of the confirmation keeps the registration.
    await cancelTrigger.click();
    await page.getByRole('button', { name: 'Keep My Spot' }).click();
    await expect(page.getByRole('button', { name: 'Keep My Spot' })).toBeHidden();
    await expect(page.getByText(/You.re In/)).toBeVisible();

    // Confirming cancels it on the server.
    await cancelTrigger.click();
    await runServerAction(page, () =>
      page.getByRole('button', { name: 'Cancel Registration' }).click(),
    );
    await openEventPage(page);
    await expect(canceledHeading).toBeVisible();
    await expect(findVisibleText(page, `${going.totalCount - 1} Going`)).toBeVisible();

    // Registering again restores it.
    await runServerAction(page, () => page.getByRole('button', { name: 'Register Again' }).click());
    await openEventPage(page);
    await expect(page.getByText(/You.re In/)).toBeVisible();
    await expect(findVisibleText(page, `${going.totalCount} Going`)).toBeVisible();
  });
});

test.describe('Message dialogs', () => {
  const messageDialogCases = [
    {
      flowName: 'invites a friend',
      triggerName: 'Invite a Friend',
      fieldLabel: "Friend's email",
      invalidText: 'not-an-email',
      errorMessage: 'Please provide a valid email address.',
      validText: 'friend@example.com',
      submitName: 'Send Invite',
      successMessage: 'Invitation sent.',
    },
    {
      flowName: 'contacts the host',
      triggerName: 'Contact the Host',
      fieldLabel: 'Message',
      invalidText: '   ',
      errorMessage: 'Message cannot be empty.',
      validText: 'Is there parking nearby?',
      submitName: 'Send Message',
      successMessage: 'Message sent.',
    },
    {
      flowName: 'reports the event',
      triggerName: 'Report Event',
      fieldLabel: 'Reason',
      invalidText: '   ',
      errorMessage: 'Reason cannot be empty.',
      validText: 'Duplicate listing.',
      submitName: 'Submit Report',
      successMessage: 'Report submitted.',
    },
  ];

  for (const dialogCase of messageDialogCases) {
    test(`${dialogCase.flowName} after rejecting invalid input`, async ({ page }) => {
      await page.getByRole('button', { name: dialogCase.triggerName }).click();
      const messageDialog = page.getByRole('dialog');
      const messageField = messageDialog.getByLabel(dialogCase.fieldLabel);
      const submitButton = messageDialog.getByRole('button', { name: dialogCase.submitName });

      await messageField.fill(dialogCase.invalidText);
      await submitButton.click();
      await expect(messageDialog.getByRole('alert')).toHaveText(dialogCase.errorMessage);

      await messageField.fill(dialogCase.validText);
      await submitButton.click();
      await expect(messageDialog.getByRole('status')).toHaveText(dialogCase.successMessage);
    });
  }
});

test.describe('Responsive layout', () => {
  const viewportCases = [
    { deviceName: 'desktop', width: 1440, height: 900 },
    { deviceName: 'tablet', width: 834, height: 1194 },
    { deviceName: 'mobile', width: 390, height: 844 },
  ];

  for (const { deviceName, width, height } of viewportCases) {
    test(`has no horizontal overflow on ${deviceName}`, async ({ page }) => {
      await page.setViewportSize({ width, height });

      const overflowWidth = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflowWidth).toBeLessThanOrEqual(0);
    });
  }

  test('collapses secondary navigation into a menu on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const navigationNames = ['Events', 'Calendars', 'Discover'];
    for (const name of navigationNames) {
      await expect(page.getByRole('link', { name })).toBeHidden();
    }

    await page.getByRole('button', { name: 'Open navigation menu' }).click();

    const navigationMenu = page.getByRole('dialog');
    for (const name of navigationNames) {
      await expect(navigationMenu.getByRole('link', { name })).toBeVisible();
    }
  });
});

// Waits for network idle so that clicks land on hydrated controls.
async function openEventPage(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
}

// The mock API cannot be reset from here, so leftover mutations are undone through the UI.
async function restoreDefaultState(page: Page) {
  const registerAgainButton = page.getByRole('button', { name: 'Register Again' });
  if (await registerAgainButton.isVisible()) {
    await runServerAction(page, () => registerAgainButton.click());
    await expect(registerAgainButton).toBeHidden();
  }

  const subscribeToggle = page.getByRole('button', { name: `Subscribe to ${presentedBy.name}` });
  const defaultPressed = String(presentedBy.isSubscribed);
  if ((await subscribeToggle.getAttribute('aria-pressed')) !== defaultPressed) {
    await runServerAction(page, () => subscribeToggle.click());
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', defaultPressed);
  }

  if (!(await page.getByText(readiness.summary).isVisible())) {
    await selectReminderChannel(page, readiness.reminderChannel);
    await expect(page.getByText(readiness.summary)).toBeVisible();
  }
}

async function selectReminderChannel(page: Page, reminderChannel: string) {
  await page.getByRole('button', { name: readiness.title }).click();
  const reminderDialog = page.getByRole('dialog', { name: readiness.title });
  const channelRadio = reminderDialog.getByRole('radio', { name: reminderChannel, exact: true });

  await runServerAction(page, () => channelRadio.check());
  await expect(channelRadio).toBeChecked();

  await reminderDialog.getByRole('button', { name: 'Done' }).click();
  await expect(reminderDialog).toBeHidden();
}

// Resolves once the real Server Action request has finished, so a reload reads the new state.
async function runServerAction(page: Page, triggerAction: () => Promise<void>) {
  const actionResponsePromise = page.waitForResponse(
    (response) => 'next-action' in response.request().headers(),
  );
  await triggerAction();

  const actionResponse = await actionResponsePromise;
  await actionResponse.finished();
}

function findVisibleText(page: Page, expectedText: string): Locator {
  return page.getByText(expectedText, { exact: true }).filter({ visible: true }).first();
}
