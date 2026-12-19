import { expect, test } from '@playwright/test';

const mockApiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

test.describe('Event Detail & Ticket Pass', () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.post(`${mockApiBaseUrl}/api/reset`);
    expect(response.ok()).toBeTruthy();
  });

  test.afterAll(async ({ request }) => {
    await request.post(`${mockApiBaseUrl}/api/reset`);
  });

  test.describe('Initial render & data binding', () => {
    test('renders API-backed event, community, host, attendee, and registration details', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Featured in')).toBeVisible();
      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: 'ARC 380' })).toHaveAttribute(
        'href',
        'https://maps.google.com/?q=ARC+380+Singapore',
      );

      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(
        page.getByText('Ted Johansson', { exact: true }),
      ).toBeVisible();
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
        page.getByText('A confirmation email has been sent to'),
      ).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'About Event' }),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'The One Person Framework' }),
      ).toHaveAttribute('href', 'https://rubyonrails.org/doctrine');
    });
  });

  test.describe('Ticket QR modal & calendar download', () => {
    test('opens Ticket QR Code modal, displays QR and attendee metadata, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrButton = page.getByRole('button', { name: /QR/i });
      await qrButton.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('img', { name: /Ticket QR code/i }),
      ).toBeVisible();
      await expect(
        dialog.getByText('Ruby SG November Meetup', { exact: true }),
      ).toBeVisible();
      await expect(dialog.getByText('Alex Smith', { exact: true })).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com', { exact: true }),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('Add to Calendar link serves a valid .ics calendar file from GET /api/calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');

      const body = await response.text();
      expect(body).toContain('BEGIN:VCALENDAR');
      expect(body).toContain('BEGIN:VEVENT');
      expect(body).toContain('SUMMARY:Ruby SG November Meetup');
      expect(body).toContain('END:VCALENDAR');
    });
  });

  test.describe('Interactive mutations & validation', () => {
    test('toggles community subscription and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const subscribeButton = page.getByRole('button', {
        name: /RubySG Meetups/i,
      });
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

      await subscribeButton.click();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /RubySG Meetups/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByLabel(/^SMS/).check();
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

    test('validates and sends friend invitation and persists invited email', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const emailInput = dialog.getByLabel("Friend's Email");
      await emailInput.fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/valid email/i);

      await emailInput.fill('friend@example.com');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('status')).toContainText(
        'friend@example.com',
      );

      await page.reload();
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      await expect(page.getByRole('dialog').getByText('friend@example.com')).toBeVisible();
    });

    test('validates and submits Contact the Host and Report Event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Contact the Host' }).click();
      let dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/empty/i);

      await dialog.getByLabel('Message').fill('Will snacks be provided?');
      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('status')).toContainText(/sent/i);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await page.getByRole('button', { name: 'Report Event' }).click();
      dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/reason/i);

      await dialog.getByLabel('Reason').fill('Duplicate listing test report');
      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('status')).toContainText(/submitted/i);
    });

    test('cancels registration with confirmation and restores with Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { name: '37 Going' }),
      ).toBeVisible();

      await page
        .getByRole('button', { name: 'canceling your registration' })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog
        .getByRole('button', { name: 'Confirm Cancellation' })
        .click();
      await expect(dialog).toBeHidden();

      await expect(
        page.getByRole('heading', { name: 'Registration Canceled' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: '36 Going' }),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Registration Canceled' }),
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

  test.describe('Responsive layout', () => {
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 834, height: 1194 },
      { name: 'mobile', width: 390, height: 844 },
    ] as const;

    for (const viewport of viewports) {
      test(`has zero horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.goto('/');

        await expect(
          page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
        ).toBeVisible();

        const hasOverflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });
        expect(hasOverflow).toBe(false);
      });
    }

    test('collapses secondary navigation into an accessible menu on mobile and keeps registration card above the fold on desktop', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');

      const registrationBox = await page
        .getByRole('region', { name: 'Registration status' })
        .boundingBox();
      expect(registrationBox).not.toBeNull();
      expect(registrationBox!.y + registrationBox!.height).toBeLessThanOrEqual(
        900,
      );

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      const menuButton = page.getByRole('button', {
        name: 'Open navigation menu',
      });
      await expect(menuButton).toBeVisible();

      const buttonBox = await menuButton.boundingBox();
      expect(buttonBox).not.toBeNull();
      expect(buttonBox!.width).toBeGreaterThanOrEqual(44);
      expect(buttonBox!.height).toBeGreaterThanOrEqual(44);

      await menuButton.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Events' })).toBeVisible();
      await expect(
        dialog.getByRole('link', { name: 'Calendars' }),
      ).toBeVisible();
      await expect(
        dialog.getByRole('link', { name: 'Discover' }),
      ).toBeVisible();
      await expect(
        dialog.getByRole('link', { name: 'Create Event' }),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  });
});
