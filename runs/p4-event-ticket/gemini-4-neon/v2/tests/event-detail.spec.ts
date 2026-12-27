import { expect, test } from '@playwright/test';

const MOCK_API_BASE_URL =
  process.env.MOCK_API_URL ?? 'http://127.0.0.1:4102';

async function resetMockApiState(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post(`${MOCK_API_BASE_URL}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event detail page', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApiState(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApiState(request);
  });

  test.describe('Initial render and data binding', () => {
    test('renders API-backed event metadata, community, hosts, attendees, and registration state', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: 'ARC 380' })).toBeVisible();
      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(page.getByText('Ted Johansson').first()).toBeVisible();
      await expect(page.getByText('Onur Ozer')).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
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
    });
  });

  test.describe('Ticket modal and calendar download', () => {
    test('opens ticket QR modal via QR button, displays pass details, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrButton = page.getByRole('button', { name: /QR/i });
      await qrButton.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(dialog.getByText('Alex Smith', { exact: true })).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com'),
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

    test('serves a valid .ics calendar file from GET /api/calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');

      const icsBody = await response.text();
      expect(icsBody).toContain('BEGIN:VCALENDAR');
      expect(icsBody).toContain('SUMMARY:Ruby SG November Meetup');
      expect(icsBody).toContain('END:VCALENDAR');
    });
  });

  test.describe('Interactive mutations', () => {
    test('toggles community subscription and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const subscribeButton = page.getByRole('button', {
        name: /subscribe/i,
      });
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

      await subscribeButton.click();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /subscribe/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel via Get Ready dialog and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByLabel('SMS').check();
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

    test('validates and submits friend invitations', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const emailInput = dialog.getByLabel(/Friend's email/i);
      await emailInput.fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(dialog.getByRole('alert')).toBeVisible();

      await emailInput.fill('friend@example.com');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(dialog.getByRole('status')).toContainText(
        'friend@example.com',
      );
    });

    test('validates and submits contact host and report event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Contact the Host' }).click();
      let dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: /Send/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByRole('textbox').fill('Will snacks be provided?');
      await dialog.getByRole('button', { name: /Send/i }).click();
      await expect(dialog.getByRole('status')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await page.getByRole('button', { name: 'Report Event' }).click();
      dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog
        .getByRole('textbox')
        .fill('Duplicate listing for the same date.');
      await dialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(dialog.getByRole('status')).toBeVisible();
    });

    test('cancels registration with confirmation and restores with Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await page
        .getByRole('button', { name: 'canceling your registration' })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Confirm Cancel' }).click();
      await expect(dialog).toBeHidden();

      await expect(
        page.getByRole('heading', { name: 'Registration Cancelled' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Register Again' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('button', { name: 'Register Again' }),
      ).toBeVisible();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(
        page.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
    });
  });

  test.describe('Responsive layout', () => {
    const viewports = [
      { label: 'desktop', width: 1440, height: 900 },
      { label: 'tablet', width: 834, height: 1194 },
      { label: 'mobile', width: 390, height: 844 },
    ];

    for (const viewport of viewports) {
      test(`has zero horizontal overflow on ${viewport.label} (${viewport.width}x${viewport.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.goto('/');

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    test('collapses secondary navigation into an accessible menu on mobile', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      const menuButton = page.getByRole('button', {
        name: /navigation menu/i,
      });
      await expect(menuButton).toBeVisible();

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

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  });
});
