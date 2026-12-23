import { expect, test } from '@playwright/test';

const MOCK_API_URL = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

test.beforeEach(async ({ request }) => {
  const resetResponse = await request.post(`${MOCK_API_URL}/api/reset`);
  expect(resetResponse.ok()).toBe(true);
});

test.afterAll(async ({ request }) => {
  await request.post(`${MOCK_API_URL}/api/reset`);
});

test.describe('Event detail initial render', () => {
  test('renders API-backed event, community, host, attendee, and registration details', async ({
    page,
  }) => {
    await page.goto('/');

    const heading = page.getByRole('heading', {
      level: 1,
      name: 'Ruby SG November Meetup',
    });
    await expect(heading).toBeVisible();

    await expect(page.getByText('Wednesday, November 13')).toBeVisible();
    await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
    await expect(page.getByRole('link', { name: 'ARC 380' })).toBeVisible();
    await expect(page.getByText('RubySG Meetups')).toBeVisible();
    await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(page.getByText('Onur Ozer')).toBeVisible();
    await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText('4h 34m')).toBeVisible();
    await expect(
      page.getByText('Profile Complete · Reminder: Email'),
    ).toBeVisible();
  });
});

test.describe('Ticket pass modal and calendar export', () => {
  test('opens Ticket QR Code pass modal, shows QR and attendee metadata, and closes with Escape', async ({
    page,
  }) => {
    await page.goto('/');

    const qrButton = page.getByRole('button', { name: /ticket qr code/i });
    await qrButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const qrImage = dialog.getByRole('img', {
      name: /ticket qr code for ruby sg november meetup/i,
    });
    await expect(qrImage).toBeVisible();
    await expect(
      dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
    ).toBeVisible();
    await expect(dialog.getByText('Alex Smith')).toBeVisible();
    await expect(
      dialog.getByText('alexsmith.mobbin+1@gmail.com'),
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('serves a valid ICS file from Add to Calendar', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await request.get('/api/calendar');
    expect(calendarResponse.status()).toBe(200);
    expect(calendarResponse.headers()['content-type']).toContain(
      'text/calendar',
    );

    const calendarBody = await calendarResponse.text();
    expect(calendarBody).toContain('BEGIN:VCALENDAR');
    expect(calendarBody).toContain('SUMMARY:Ruby SG November Meetup');
    expect(calendarBody).toContain('END:VCALENDAR');
  });
});

test.describe('Interactive mutations and validation', () => {
  test('toggles community subscription and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');

    const subscribeButton = page.getByRole('button', {
      name: /subscribed to rubysg meetups/i,
    });
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

    await subscribeButton.click();

    const unsubscribedButton = page.getByRole('button', {
      name: /subscribe to rubysg meetups/i,
    });
    await expect(unsubscribedButton).toHaveAttribute('aria-pressed', 'false');

    await page.reload();
    await expect(
      page.getByRole('button', { name: /subscribe to rubysg meetups/i }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('updates reminder channel and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');

    const reminderTrigger = page.getByRole('button', {
      name: /get ready for the event/i,
    });
    await reminderTrigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const smsRadio = dialog.getByRole('radio', { name: /sms/i });
    await smsRadio.check();
    await dialog.getByRole('button', { name: 'Save Preference' }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText('Profile Complete · Reminder: SMS'),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByText('Profile Complete · Reminder: SMS'),
    ).toBeVisible();
  });

  test('validates and submits friend invitation', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const emailInput = dialog.getByLabel("Friend's email");
    await emailInput.fill('not-an-email');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();

    await expect(dialog.getByRole('alert')).toContainText(
      /valid email address/i,
    );

    await emailInput.fill('friend@example.com');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();

    await expect(dialog.getByRole('status')).toContainText(
      'Invitation sent to friend@example.com.',
    );
    await expect(
      dialog.getByText('friend@example.com', { exact: true }),
    ).toBeVisible();
  });

  test('validates and submits contact host message', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Contact the Host' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Send Message' }).click();
    await expect(dialog.getByRole('alert')).toContainText(/enter a message/i);

    await dialog.getByLabel('Message').fill('Will snacks be provided?');
    await dialog.getByRole('button', { name: 'Send Message' }).click();

    await expect(dialog.getByRole('status')).toContainText(
      /message has been sent/i,
    );
  });

  test('validates and submits event report', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Report Event' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Submit Report' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      /describe the reason/i,
    );

    await dialog.getByLabel('Reason').fill('Incorrect venue floor number.');
    await dialog.getByRole('button', { name: 'Submit Report' }).click();

    await expect(dialog.getByRole('status')).toContainText(
      /report has been submitted/i,
    );
  });

  test('cancels registration and restores it with Register Again', async ({
    page,
  }) => {
    await page.goto('/');

    await page
      .getByRole('button', { name: 'canceling your registration' })
      .click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toBeVisible();

    await confirmDialog
      .getByRole('button', { name: 'Confirm Cancellation' })
      .click();
    await expect(confirmDialog).toBeHidden();

    await expect(
      page.getByRole('heading', { name: 'Registration Canceled' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Registration Canceled' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
  });
});

test.describe('Responsive layout', () => {
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const viewport of viewports) {
    test(`has zero horizontal overflow on ${viewport.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.goto('/');

      const overflow = await page.evaluate(() => {
        return (
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
        );
      });

      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('collapses secondary navigation into an accessible menu on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const desktopNav = page.getByRole('navigation', {
      name: 'Primary navigation',
    });
    await expect(desktopNav).toBeHidden();

    const menuButton = page.getByRole('button', {
      name: 'Open navigation menu',
    });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    const mobileDialog = page.getByRole('dialog');
    await expect(mobileDialog).toBeVisible();
    await expect(
      mobileDialog.getByRole('link', { name: 'Events' }),
    ).toBeVisible();
    await expect(
      mobileDialog.getByRole('link', { name: 'Calendars' }),
    ).toBeVisible();
    await expect(
      mobileDialog.getByRole('link', { name: 'Discover' }),
    ).toBeVisible();
    await expect(
      mobileDialog.getByRole('link', { name: 'Create Event' }),
    ).toBeVisible();
  });
});
