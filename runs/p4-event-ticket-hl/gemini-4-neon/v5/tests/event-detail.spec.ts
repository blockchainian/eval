import { expect, test } from '@playwright/test';

const MOCK_API_BASE_URL =
  process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

test.beforeEach(async ({ request }) => {
  const response = await request.post(`${MOCK_API_BASE_URL}/api/reset`);
  expect(response.ok()).toBeTruthy();
});

test.afterAll(async ({ request }) => {
  await request.post(`${MOCK_API_BASE_URL}/api/reset`);
});

test.describe('Event Detail Page — Initial Render & Data Binding', () => {
  test('renders API-backed event, schedule, venue, community, hosts, attendees, and registration state', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
    ).toBeVisible();
    await expect(page.getByText('Wednesday, November 13')).toBeVisible();
    await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
    await expect(page.getByRole('link', { name: /ARC 380/i })).toBeVisible();
    await expect(page.getByText('RubySG Meetups')).toBeVisible();
    await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(page.getByText('Onur Ozer', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: '37 Going' }),
    ).toBeVisible();
    await expect(
      page.getByText('Elisha Tan, Ryan Teo and 35 others'),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: "You're In" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        'A confirmation email has been sent to alexsmith.mobbin+1@gmail.com.',
      ),
    ).toBeVisible();
    await expect(
      page.getByText('Profile Complete · Reminder: Email'),
    ).toBeVisible();
  });
});

test.describe('Ticket QR Pass Modal & Calendar Download', () => {
  test('opens Ticket QR Code modal, displays QR and attendee metadata, and closes with Escape', async ({
    page,
  }) => {
    await page.goto('/');

    const qrButton = page.getByRole('button', { name: /QR/i });
    await expect(qrButton).toBeVisible();
    await qrButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
    ).toBeVisible();
    await expect(
      dialog.getByText('Alex Smith', { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByText('alexsmith.mobbin+1@gmail.com', { exact: true }),
    ).toBeVisible();

    const qrImage = dialog.getByRole('img', { name: /QR code/i });
    await expect(qrImage).toBeVisible();
    const isLoaded = await qrImage.evaluate(
      (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
    );
    expect(isLoaded).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('Add to Calendar link serves a valid .ics file from GET /api/calendar', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const calendarLink = page.getByRole('link', { name: /Add to Calendar/i });
    await expect(calendarLink).toBeVisible();
    const href = await calendarLink.getAttribute('href');
    expect(href).toBeTruthy();
    expect(href).toContain('/api/calendar');

    const response = await request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    const body = await response.text();
    expect(body).toContain('BEGIN:VCALENDAR');
    expect(body).toContain('SUMMARY:Ruby SG November Meetup');
    expect(body).toContain('END:VCALENDAR');
  });
});

test.describe('Interactive Mutations & Validation', () => {
  test('toggles community subscription and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');

    const subscribeButton = page.getByRole('button', {
      name: /Subscribe.*RubySG Meetups/i,
    });
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

    await subscribeButton.click();
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

    await page.reload();
    await expect(
      page.getByRole('button', { name: /Subscribe.*RubySG Meetups/i }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('updates reminder channel from Get Ready for the Event and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByText('SMS', { exact: true }).click();
    await dialog.getByRole('button', { name: 'Save Reminder' }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByText('Profile Complete · Reminder: SMS'),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByText('Profile Complete · Reminder: SMS'),
    ).toBeVisible();
  });

  test('invites a friend with validation error on invalid email and persists valid invite', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /Invite a Friend/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const emailInput = dialog.getByLabel(/Friend's Email/i);
    await emailInput.fill('not-an-email');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(dialog.getByRole('alert')).toContainText(/valid email/i);

    await emailInput.fill('friend@ruby.sg');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(dialog.getByRole('status')).toContainText('friend@ruby.sg');

    await page.keyboard.press('Escape');
    await page.reload();

    await page.getByRole('button', { name: /Invite a Friend/i }).click();
    await expect(page.getByRole('dialog')).toContainText('friend@ruby.sg');
  });

  test('validates and submits Contact the Host and Report Event dialogs', async ({
    page,
  }) => {
    await page.goto('/');

    // Contact the Host
    await page.getByRole('button', { name: 'Contact the Host' }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Send Message' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();

    await dialog
      .getByLabel('Message')
      .fill('Is there bicycle parking near ARC 380?');
    await dialog.getByRole('button', { name: 'Send Message' }).click();
    await expect(dialog.getByRole('status')).toContainText(/sent to the host/i);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Report Event
    await page.getByRole('button', { name: 'Report Event' }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Submit Report' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();

    await dialog
      .getByLabel('Reason')
      .fill('Duplicate listing with outdated time.');
    await dialog.getByRole('button', { name: 'Submit Report' }).click();
    await expect(dialog.getByRole('status')).toContainText(/submitted/i);
    await page.keyboard.press('Escape');
  });

  test('cancels registration via confirmation dialog and restores with Register Again', async ({
    page,
  }) => {
    await page.goto('/');

    await page
      .getByRole('button', { name: /canceling your registration/i })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Confirm Cancel' }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole('heading', { name: 'Registration Cancelled' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: '36 Going' }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Register Again' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(
      page.getByRole('heading', { name: "You're In" }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: '37 Going' }),
    ).toBeVisible();
  });
});

test.describe('Responsive Layout & Mobile Navigation', () => {
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const vp of viewports) {
    test(`has zero horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(hasOverflow).toBe(false);
    });
  }

  test('collapses secondary navigation into an accessible menu on mobile (< 768px)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const desktopNav = page.getByRole('navigation', { name: 'Primary' });
    await expect(desktopNav).toBeHidden();

    const menuButton = page.getByRole('button', {
      name: /Open navigation menu/i,
    });
    await expect(menuButton).toBeVisible();

    const box = await menuButton.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);

    await menuButton.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Events' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Calendars' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Discover' })).toBeVisible();
    await expect(
      dialog.getByRole('link', { name: 'Create Event' }),
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
