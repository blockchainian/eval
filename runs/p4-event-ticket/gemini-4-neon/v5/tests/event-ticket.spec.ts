import { expect, test, type APIRequestContext } from '@playwright/test';

const MOCK_API_BASE_URL =
  process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApiState(request: APIRequestContext): Promise<void> {
  const response = await request.post(`${MOCK_API_BASE_URL}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event Detail & Ticket Pass', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApiState(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApiState(request);
  });

  test.describe('Initial render and data binding', () => {
    test('renders API-backed event details, hosts, community, and registration state', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: /ARC 380/ })).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(
        page.getByText('Ted Johansson', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Onur Ozer')).toBeVisible();
      await expect(page.getByText("You're In")).toBeVisible();
      await expect(page.getByText('4h 34m')).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();
    });
  });

  test.describe('Ticket modal and calendar download', () => {
    test('opens Ticket QR Code modal, displays QR and attendee metadata, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrButton = page.getByRole('button', { name: /ticket qr/i });
      await qrButton.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('img', { name: /ticket qr code/i }),
      ).toBeVisible();
      await expect(dialog.getByText('Ruby SG November Meetup')).toBeVisible();
      await expect(dialog.getByText('Alex Smith')).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com'),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid .ics calendar file from /api/calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: /add to calendar/i });
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');

      const body = await response.text();
      expect(body).toContain('BEGIN:VCALENDAR');
      expect(body).toContain('SUMMARY:Ruby SG November Meetup');
      expect(body).toContain('END:VCALENDAR');
    });
  });

  test.describe('Interactive mutations', () => {
    test('toggles community subscription and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const subscribeButton = page.getByRole('button', {
        name: /subscrib(e|ed) to rubysg meetups/i,
      });
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

      await subscribeButton.click();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', {
          name: /subscrib(e|ed) to rubysg meetups/i,
        }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /get ready for the event/i }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('radio', { name: /sms/i }).click();
      await dialog.getByRole('button', { name: 'Save' }).click();

      await expect(dialog).toBeHidden();
      await expect(
        page.getByText('Profile Complete · Reminder: SMS'),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByText('Profile Complete · Reminder: SMS'),
      ).toBeVisible();
    });

    test('validates and submits friend invitations', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /invite a friend/i }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByLabel('Email Address').fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel('Email Address').fill('dev@ruby.sg');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('status')).toContainText('dev@ruby.sg');
    });

    test('validates and submits contact host and report event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Contact the Host' }).click();
      let dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel('Message').fill('Will snacks be provided?');
      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('status')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await page.getByRole('button', { name: 'Report Event' }).click();
      dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel('Reason').fill('Duplicate listing');
      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('status')).toBeVisible();
    });

    test('cancels registration and restores it with Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await page
        .getByRole('button', { name: /canceling your registration/i })
        .click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog
        .getByRole('button', { name: /confirm cancellation/i })
        .click();

      await expect(page.getByText('Registration Canceled')).toBeVisible();
      await expect(page.getByText('36 Going')).toBeVisible();

      await page.reload();
      await expect(page.getByText('Registration Canceled')).toBeVisible();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(page.getByText("You're In")).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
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

        await expect(
          page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
        ).toBeVisible();

        const hasOverflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth
          );
        });
        expect(hasOverflow).toBe(false);
      });
    }

    test('collapses secondary navigation into an accessible menu on mobile', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      const menuButton = page.getByRole('button', {
        name: /open navigation menu/i,
      });
      await expect(menuButton).toBeVisible();

      await menuButton.click();

      const menuDialog = page.getByRole('dialog');
      await expect(menuDialog).toBeVisible();
      await expect(
        menuDialog.getByRole('link', { name: 'Events' }),
      ).toBeVisible();
      await expect(
        menuDialog.getByRole('link', { name: 'Calendars' }),
      ).toBeVisible();
      await expect(
        menuDialog.getByRole('link', { name: 'Discover' }),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(menuDialog).toBeHidden();
    });
  });
});
