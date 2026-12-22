import { expect, test } from '@playwright/test';

const MOCK_API_URL = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApi(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post(`${MOCK_API_URL}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event Detail & Ticket Pass', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApi(request);
  });

  test.describe('Initial render and data binding', () => {
    test('renders API-backed event details, community, hosts, attendees, and registration state', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: 'ARC 380' })).toBeVisible();
      await expect(page.getByText('Singapore', { exact: true }).first()).toBeVisible();

      await expect(
        page.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          'A confirmation email has been sent to alexsmith.mobbin+1@gmail.com.',
        ),
      ).toBeVisible();

      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(
        page.getByText('Ted Johansson', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Onur Ozer', { exact: true })).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
      await expect(
        page.getByText('Elisha Tan, Ryan Teo and 35 others'),
      ).toBeVisible();
    });
  });

  test.describe('Ticket QR modal and calendar download', () => {
    test('opens the ticket QR modal, shows QR and attendee metadata, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrTrigger = page.getByRole('button', { name: /qr/i });
      await qrTrigger.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const qrImage = dialog.getByRole('img', {
        name: /QR code/i,
      });
      await expect(qrImage).toBeVisible();
      await expect
        .poll(() =>
          qrImage.evaluate((img: HTMLImageElement) => img.naturalWidth),
        )
        .toBeGreaterThan(0);

      await expect(
        dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(
        dialog.getByText('Alex Smith', { exact: true }),
      ).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com', { exact: true }),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid .ics calendar download via GET /api/calendar', async ({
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
      expect(body).toContain('Ruby SG November Meetup');
    });
  });

  test.describe('Interactive mutations', () => {
    test('toggles community subscription and persists across reloads', async ({
      page,
    }) => {
      await page.goto('/');

      const subscribeButton = page.getByRole('button', {
        name: /subscrib/i,
      });
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

      await subscribeButton.click();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /subscrib/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel and persists across reloads', async ({
      page,
    }) => {
      await page.goto('/');

      await page
        .getByRole('button', { name: /Get Ready for the Event/i })
        .click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('radio', { name: /SMS/i }).click();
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

    test('validates and sends friend invitation', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Invite a Friend' }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const emailInput = dialog.getByLabel("Friend's Email");
      await emailInput.fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('alert')).toContainText(
        /valid email/i,
      );

      await emailInput.fill('friend@example.com');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('status')).toContainText(
        'friend@example.com',
      );

      await page.keyboard.press('Escape');
      await page.reload();

      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      await expect(
        page.getByRole('dialog').getByText('friend@example.com'),
      ).toBeVisible();
    });

    test('validates and submits contact host and report event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      // Contact the Host
      await page.getByRole('button', { name: 'Contact the Host' }).click();
      const contactDialog = page.getByRole('dialog');
      await expect(contactDialog).toBeVisible();

      await contactDialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(contactDialog.getByRole('alert')).toContainText(
        /cannot be empty/i,
      );

      await contactDialog
        .getByLabel('Message')
        .fill('Will food be provided at the meetup?');
      await contactDialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(contactDialog.getByRole('status')).toContainText(/sent/i);
      await page.keyboard.press('Escape');
      await expect(contactDialog).toBeHidden();

      // Report Event
      await page.getByRole('button', { name: 'Report Event' }).click();
      const reportDialog = page.getByRole('dialog');
      await expect(reportDialog).toBeVisible();

      await reportDialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(reportDialog.getByRole('alert')).toContainText(
        /cannot be empty/i,
      );

      await reportDialog
        .getByLabel('Reason')
        .fill('Venue details need an update.');
      await reportDialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(reportDialog.getByRole('status')).toContainText(/submitted/i);
    });

    test('cancels registration with confirmation and restores via Register Again', async ({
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
      await expect(page.getByText('36 Going')).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Registration Cancelled' }),
      ).toBeVisible();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(
        page.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: "You're In" }),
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
      test(`has zero horizontal overflow at ${viewport.name} (${viewport.width}x${viewport.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.goto('/');

        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));

        expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
      });
    }

    test('collapses secondary navigation into an accessible mobile menu and keeps task-first vertical order', async ({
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
      await page.keyboard.press('Escape');

      // Verify task-first vertical order: cover -> header -> registration -> about -> community
      const coverBox = await page
        .getByRole('img', { name: /event cover/i })
        .boundingBox();
      const titleBox = await page
        .getByRole('heading', { level: 1 })
        .boundingBox();
      const regBox = await page
        .getByRole('heading', { name: "You're In" })
        .boundingBox();
      const aboutBox = await page
        .getByRole('heading', { name: 'About Event' })
        .boundingBox();
      const hostedBox = await page
        .getByRole('heading', { name: 'Hosted By' })
        .boundingBox();

      expect(coverBox).not.toBeNull();
      expect(titleBox).not.toBeNull();
      expect(regBox).not.toBeNull();
      expect(aboutBox).not.toBeNull();
      expect(hostedBox).not.toBeNull();

      expect(coverBox!.y).toBeLessThan(titleBox!.y);
      expect(titleBox!.y).toBeLessThan(regBox!.y);
      expect(regBox!.y).toBeLessThan(aboutBox!.y);
      expect(aboutBox!.y).toBeLessThan(hostedBox!.y);
    });
  });
});
