import { expect, test } from '@playwright/test';

const mockApiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4108';

async function resetMockApi(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post(`${mockApiBaseUrl}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event detail and ticket pass', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApi(request);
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
      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
      await expect(page.getByText('Onur Ozer', { exact: true })).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
      await expect(page.getByText('Elisha Tan, Ryan Teo and 35 others')).toBeVisible();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();
    });
  });

  test.describe('Ticket modal and calendar download', () => {
    test('opens ticket QR modal with attendee metadata and closes on Escape', async ({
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
      await expect(dialog.getByText('Ruby SG November Meetup')).toBeVisible();
      await expect(dialog.getByText('Alex Smith', { exact: true })).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com', { exact: true }),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid ICS file from Add to Calendar', async ({ page, request }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: /Add to Calendar/i });
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');

      const icsText = await response.text();
      expect(icsText).toContain('BEGIN:VCALENDAR');
      expect(icsText).toContain('SUMMARY:Ruby SG November Meetup');
      expect(icsText).toContain('END:VCALENDAR');
    });
  });

  test.describe('Interactive mutations', () => {
    test('toggles community subscription and persists across reload', async ({ page }) => {
      await page.goto('/');

      const toggleButton = page.getByRole('button', { name: /Subscrib/i });
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'true');

      await toggleButton.click();
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /Subscrib/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel and persists across reload', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('radio', { name: 'SMS' }).check();
      await dialog.getByRole('button', { name: /Save/i }).click();

      await expect(dialog).toBeHidden();
      await expect(page.getByText('Profile Complete · Reminder: SMS')).toBeVisible();

      await page.reload();
      await expect(page.getByText('Profile Complete · Reminder: SMS')).toBeVisible();
    });

    test('validates and submits invite friend dialog', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Invite a Friend/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const emailInput = dialog.getByLabel(/email/i);
      await emailInput.fill('not-an-email');
      await dialog.getByRole('button', { name: /Send Invite/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await emailInput.fill('friend@example.com');
      await dialog.getByRole('button', { name: /Send Invite/i }).click();
      await expect(
        dialog.getByText('friend@example.com', { exact: true }),
      ).toBeVisible();
    });

    test('validates and submits contact host dialog', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Contact the Host/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: /Send Message/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel(/message/i).fill('Is there parking near ARC 380?');
      await dialog.getByRole('button', { name: /Send Message/i }).click();
      await expect(dialog.getByText(/sent/i)).toBeVisible();
    });

    test('validates and submits report event dialog', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Report Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel(/reason/i).fill('Duplicate event listing');
      await dialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(dialog.getByText(/submitted|received|reported/i)).toBeVisible();
    });

    test('cancels registration after confirmation and restores via Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /canceling your registration/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: /Confirm Cancellation/i }).click();
      await expect(dialog).toBeHidden();

      await expect(
        page.getByRole('button', { name: /Register Again/i }),
      ).toBeVisible();
      await expect(page.getByText('36 Going')).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('button', { name: /Register Again/i }),
      ).toBeVisible();

      await page.getByRole('button', { name: /Register Again/i }).click();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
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
      test(`has zero horizontal overflow at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.goto('/');

        const hasOverflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });

        expect(hasOverflow).toBe(false);
      });
    }

    test('collapses secondary navigation into an accessible menu on mobile', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      const menuButton = page.getByRole('button', { name: /Open navigation menu/i });
      await expect(menuButton).toBeVisible();

      const box = await menuButton.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);

      await menuButton.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Events' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Calendars' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Discover' })).toBeVisible();
    });
  });
});
