import { expect, test } from '@playwright/test';

const RESPONSIVE_VIEWPORTS = [
  { label: 'desktop', width: 1440, height: 900 },
  { label: 'tablet', width: 834, height: 1194 },
  { label: 'mobile', width: 390, height: 844 },
] as const;

test.describe('Initial render and data binding', () => {
  test('renders event details, hosts, community, and registration status from the API', async ({
    page,
  }) => {
    await page.goto('/');

    const eventTitle = page.getByRole('heading', {
      level: 1,
      name: 'Ruby SG November Meetup',
    });
    const eventDate = page.getByText('Wednesday, November 13');
    const eventTimeRange = page.getByText('6:30 PM - 8:30 PM GMT+8');
    const venueLink = page.getByRole('link', { name: /ARC 380/ });
    const goingHeading = page.getByRole('heading', { name: '37 Going' });
    const communityLink = page.getByRole('link', {
      name: 'RubySG Meetups',
      exact: true,
    });
    const registrationHeading = page.getByRole('heading', {
      name: "You're In",
    });

    await expect(eventTitle).toBeVisible();
    await expect(eventDate).toBeVisible();
    await expect(eventTimeRange).toBeVisible();
    await expect(venueLink).toBeVisible();
    await expect(goingHeading).toBeVisible();
    await expect(communityLink).toBeVisible();
    await expect(registrationHeading).toBeVisible();

    const sidebarRegion = page.getByRole('complementary', {
      name: 'Event community, hosts, and attendees',
    });
    const tedHost = sidebarRegion.getByText('Ted Johansson', { exact: true });
    const onurHost = sidebarRegion.getByText('Onur Ozer', { exact: true });

    await expect(tedHost).toBeVisible();
    await expect(onurHost).toBeVisible();
  });
});

test.describe('Ticket modal and calendar download', () => {
  test('opens the ticket QR modal, shows attendee metadata, and closes with Escape', async ({
    page,
  }) => {
    await page.goto('/');

    const qrTriggerButton = page.getByRole('button', { name: /QR/i });
    await qrTriggerButton.click();

    const ticketDialog = page.getByRole('dialog', {
      name: 'Ruby SG November Meetup',
    });
    await expect(ticketDialog).toBeVisible();

    const qrCodeImage = ticketDialog.getByRole('img', {
      name: /Ticket QR code for Ruby SG November Meetup/i,
    });
    const attendeeName = ticketDialog.getByText('Alex Smith', { exact: true });
    const attendeeEmail = ticketDialog.getByText(
      'alexsmith.mobbin+1@gmail.com',
      { exact: true },
    );

    await expect(qrCodeImage).toBeVisible();
    await expect(attendeeName).toBeVisible();
    await expect(attendeeEmail).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(ticketDialog).toBeHidden();
  });

  test('links Add to Calendar to /api/calendar and serves a valid ICS payload', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await request.get('/api/calendar');
    expect(calendarResponse.status()).toBe(200);

    const contentTypeHeader = calendarResponse.headers()['content-type'] ?? '';
    expect(contentTypeHeader).toContain('text/calendar');

    const calendarPayload = await calendarResponse.text();
    expect(calendarPayload).toContain('BEGIN:VCALENDAR');
    expect(calendarPayload).toContain('Ruby SG November Meetup');
  });
});

test.describe('Interactive mutations', () => {
  test('toggles community subscription, persists across reload, and restores initial state', async ({
    page,
  }) => {
    await page.goto('/');

    const subscribeButton = page.getByRole('button', {
      name: /RubySG Meetups/i,
    });
    const initialPressedState =
      await subscribeButton.getAttribute('aria-pressed');
    const toggledPressedState =
      initialPressedState === 'true' ? 'false' : 'true';

    // Toggle subscription and wait for the Server Action response before reload
    const toggleResponsePromise = page.waitForResponse((response) => {
      return response.request().method() === 'POST' && response.status() === 200;
    });
    await subscribeButton.click();
    await toggleResponsePromise;
    await expect(subscribeButton).toHaveAttribute(
      'aria-pressed',
      toggledPressedState,
    );

    await page.reload();

    const reloadedSubscribeButton = page.getByRole('button', {
      name: /RubySG Meetups/i,
    });
    await expect(reloadedSubscribeButton).toHaveAttribute(
      'aria-pressed',
      toggledPressedState,
    );

    // Restore original subscription state
    const restoreResponsePromise = page.waitForResponse((response) => {
      return response.request().method() === 'POST' && response.status() === 200;
    });
    await reloadedSubscribeButton.click();
    await restoreResponsePromise;
    await expect(reloadedSubscribeButton).toHaveAttribute(
      'aria-pressed',
      initialPressedState ?? 'true',
    );
  });

  test('updates reminder channel, persists across reload, and restores Email', async ({
    page,
  }) => {
    await page.goto('/');

    const readinessTrigger = page.getByRole('button', {
      name: /Get Ready for the Event/i,
    });
    await readinessTrigger.click();

    const reminderDialog = page.getByRole('dialog', {
      name: 'Reminder Preference',
    });
    await expect(reminderDialog).toBeVisible();

    const smsRadio = reminderDialog.getByRole('radio', { name: /SMS/i });
    await smsRadio.check();

    const saveReminderButton = reminderDialog.getByRole('button', {
      name: 'Save Reminder',
    });
    await saveReminderButton.click();
    await expect(reminderDialog).toBeHidden();

    const smsSummary = page.getByText('Profile Complete · Reminder: SMS');
    await expect(smsSummary).toBeVisible();

    await page.reload();
    await expect(smsSummary).toBeVisible();

    // Restore default Email reminder channel
    await readinessTrigger.click();
    await expect(reminderDialog).toBeVisible();

    const emailRadio = reminderDialog.getByRole('radio', { name: /Email/i });
    await emailRadio.check();
    await saveReminderButton.click();
    await expect(reminderDialog).toBeHidden();

    const emailSummary = page.getByText('Profile Complete · Reminder: Email');
    await expect(emailSummary).toBeVisible();
  });

  test('validates invalid invite email and confirms a valid friend invitation', async ({
    page,
  }) => {
    await page.goto('/');

    const inviteTrigger = page.getByRole('button', {
      name: 'Invite a Friend',
    });
    await inviteTrigger.click();

    const inviteDialog = page.getByRole('dialog', {
      name: 'Invite a Friend',
    });
    await expect(inviteDialog).toBeVisible();

    const emailInput = inviteDialog.getByLabel('Email Address');
    const sendInviteButton = inviteDialog.getByRole('button', {
      name: 'Send Invite',
    });

    await emailInput.fill('not-an-email');
    await sendInviteButton.click();

    const validationAlert = inviteDialog.getByRole('alert');
    await expect(validationAlert).toBeVisible();

    await emailInput.fill('friend@example.com');
    await sendInviteButton.click();

    const confirmationStatus = inviteDialog.getByRole('status');
    await expect(confirmationStatus).toContainText('friend@example.com');

    await page.keyboard.press('Escape');
    await expect(inviteDialog).toBeHidden();
  });

  test('validates and submits Contact the Host and Report Event dialogs', async ({
    page,
  }) => {
    await page.goto('/');

    // Contact the Host flow
    const contactTrigger = page.getByRole('button', {
      name: 'Contact the Host',
    });
    await contactTrigger.click();

    const contactDialog = page.getByRole('dialog', {
      name: 'Contact the Host',
    });
    await expect(contactDialog).toBeVisible();

    const sendMessageButton = contactDialog.getByRole('button', {
      name: 'Send Message',
    });
    await sendMessageButton.click();
    await expect(contactDialog.getByRole('alert')).toBeVisible();

    const messageInput = contactDialog.getByLabel('Message');
    await messageInput.fill('Is there bicycle parking near ARC 380?');
    await sendMessageButton.click();
    await expect(contactDialog.getByRole('status')).toContainText(
      'sent to the host',
    );

    await page.keyboard.press('Escape');
    await expect(contactDialog).toBeHidden();

    // Report Event flow
    const reportTrigger = page.getByRole('button', { name: 'Report Event' });
    await reportTrigger.click();

    const reportDialog = page.getByRole('dialog', { name: 'Report Event' });
    await expect(reportDialog).toBeVisible();

    const submitReportButton = reportDialog.getByRole('button', {
      name: 'Submit Report',
    });
    await submitReportButton.click();
    await expect(reportDialog.getByRole('alert')).toBeVisible();

    const reasonInput = reportDialog.getByLabel('Reason');
    await reasonInput.fill('Incorrect venue floor listed in details.');
    await submitReportButton.click();
    await expect(reportDialog.getByRole('status')).toContainText(
      'report has been submitted',
    );

    await page.keyboard.press('Escape');
    await expect(reportDialog).toBeHidden();
  });

  test('cancels registration, persists across reload, and restores via Register Again', async ({
    page,
  }) => {
    await page.goto('/');

    const cancelLinkButton = page.getByRole('button', {
      name: 'canceling your registration',
    });
    await cancelLinkButton.click();

    const cancelDialog = page.getByRole('dialog', {
      name: 'Cancel Registration?',
    });
    await expect(cancelDialog).toBeVisible();

    const confirmCancelButton = cancelDialog.getByRole('button', {
      name: 'Confirm Cancellation',
    });
    await confirmCancelButton.click();
    await expect(cancelDialog).toBeHidden();

    const cancelledHeading = page.getByRole('heading', {
      name: 'Registration Cancelled',
    });
    const reducedGoingHeading = page.getByRole('heading', {
      name: '36 Going',
    });
    const registerAgainButton = page.getByRole('button', {
      name: 'Register Again',
    });

    await expect(cancelledHeading).toBeVisible();
    await expect(reducedGoingHeading).toBeVisible();
    await expect(registerAgainButton).toBeVisible();

    await page.reload();

    await expect(cancelledHeading).toBeVisible();
    await expect(reducedGoingHeading).toBeVisible();
    await expect(registerAgainButton).toBeVisible();

    // Restore registration state
    await registerAgainButton.click();

    const confirmedHeading = page.getByRole('heading', { name: "You're In" });
    const restoredGoingHeading = page.getByRole('heading', {
      name: '37 Going',
    });

    await expect(confirmedHeading).toBeVisible();
    await expect(restoredGoingHeading).toBeVisible();
  });
});

test.describe('Responsive layout', () => {
  for (const viewport of RESPONSIVE_VIEWPORTS) {
    test(`renders with zero horizontal overflow at ${viewport.label} (${viewport.width}x${viewport.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.goto('/');

      const hasHorizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });

      expect(hasHorizontalOverflow).toBe(false);
    });
  }

  test('collapses secondary navigation into an accessible menu dialog on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const desktopPrimaryNav = page.getByRole('navigation', {
      name: 'Primary navigation',
    });
    const mobileMenuButton = page.getByRole('button', {
      name: 'Open navigation menu',
    });

    await expect(desktopPrimaryNav).toBeHidden();
    await expect(mobileMenuButton).toBeVisible();

    await mobileMenuButton.click();

    const navigationDialog = page.getByRole('dialog', { name: 'Navigation' });
    await expect(navigationDialog).toBeVisible();

    const mobileNav = navigationDialog.getByRole('navigation', {
      name: 'Mobile navigation',
    });
    const eventsLink = mobileNav.getByRole('link', { name: 'Events' });
    await expect(mobileNav).toBeVisible();
    await expect(eventsLink).toBeVisible();

    const closeMenuButton = navigationDialog.getByRole('button', {
      name: 'Close navigation menu',
    });
    await closeMenuButton.click();
    await expect(navigationDialog).toBeHidden();
  });
});
