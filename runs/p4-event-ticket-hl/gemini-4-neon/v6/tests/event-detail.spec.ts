import { expect, test } from '@playwright/test';

const MOCK_API_BASE = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApiState() {
  const response = await fetch(`${MOCK_API_BASE}/api/reset`, {
    method: 'POST',
  });
  expect(response.ok).toBe(true);
}

test.describe('Event Detail & Ticket Pass', () => {
  test.beforeEach(async () => {
    await resetMockApiState();
  });

  test.afterAll(async () => {
    await resetMockApiState();
  });

  test.describe('Initial render and API data binding', () => {
    test('renders event detail, schedule, venue, community, hosts, going summary, and registration confirmation', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Featured in')).toBeVisible();
      await expect(page.getByText('Singapore').first()).toBeVisible();

      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: 'ARC 380' })).toBeVisible();

      await expect(
        page.getByRole('heading', { level: 2, name: "You're In" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          'A confirmation email has been sent to alexsmith.mobbin+1@gmail.com.',
        ),
      ).toBeVisible();
      await expect(page.getByText('Starting in')).toBeVisible();
      await expect(page.getByText('4h 34m')).toBeVisible();
      await expect(page.getByText('Get Ready for the Event')).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();

      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(page.getByText('Ted Johansson').first()).toBeVisible();
      await expect(page.getByText('Onur Ozer')).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
      await expect(
        page.getByText('Elisha Tan, Ryan Teo and 35 others'),
      ).toBeVisible();
      await expect(
        page.getByText('Build and deploy a Rails 8 app in under 30 mins'),
      ).toBeVisible();
    });
  });

  test.describe('Ticket QR modal and calendar download', () => {
    test('opens the ticket QR code modal, displays QR and attendee metadata, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrButton = page.getByRole('button', { name: /QR|ticket/i }).first();
      await qrButton.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('img', { name: /Ticket QR code/i }),
      ).toBeVisible();
      await expect(
        dialog.getByText('Ruby SG November Meetup'),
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

    test('serves a valid .ics calendar file from GET /api/calendar linked by Add to Calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
      await expect(calendarLink).toBeVisible();
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');
      expect(response.headers()['content-disposition']).toContain('.ics');

      const body = await response.text();
      expect(body).toContain('BEGIN:VCALENDAR');
      expect(body).toContain('BEGIN:VEVENT');
      expect(body).toContain('SUMMARY:Ruby SG November Meetup');
      expect(body).toContain('END:VCALENDAR');
    });
  });

  test.describe('Interactive mutations and validation', () => {
    test('toggles community subscription and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const toggleButton = page.getByRole('button', {
        name: /Subscribed to RubySG Meetups|Subscribe to RubySG Meetups/i,
      });
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'true');

      await toggleButton.click();
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', {
          name: /Subscribed to RubySG Meetups|Subscribe to RubySG Meetups/i,
        }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel from Get Ready for the Event and persists across reload', async ({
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

    test('validates and sends friend invitation via Invite a Friend dialog', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByLabel("Friend's Email").fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/valid email/i);

      await dialog.getByLabel("Friend's Email").fill('friend@example.com');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('status')).toContainText(
        'friend@example.com',
      );

      await page.reload();
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      await expect(page.getByRole('dialog')).toContainText('friend@example.com');
    });

    test('validates and submits Contact the Host and Report Event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Contact the Host' }).click();
      let dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel('Message').fill('Is dinner provided at the venue?');
      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('status')).toContainText(/sent/i);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await page.getByRole('button', { name: 'Report Event' }).click();
      dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel('Reason').fill('Incorrect venue unit number listed.');
      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('status')).toContainText(/submitted/i);
    });

    test('cancels registration after confirmation and restores it via Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(page.getByText('37 Going')).toBeVisible();
      await page
        .getByRole('button', { name: 'canceling your registration' })
        .click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm Cancel' }).click();
      await expect(dialog).toBeHidden();

      await expect(
        page.getByRole('button', { name: 'Register Again' }),
      ).toBeVisible();
      await expect(page.getByText('36 Going')).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('button', { name: 'Register Again' }),
      ).toBeVisible();
      await expect(page.getByText('36 Going')).toBeVisible();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(
        page.getByRole('heading', { level: 2, name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
    });
  });

  test.describe('Responsive layout and mobile navigation', () => {
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 834, height: 1194 },
      { name: 'mobile', width: 390, height: 844 },
    ];

    for (const viewport of viewports) {
      test(`has zero horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.goto('/');

        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - window.innerWidth;
        });

        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    test('collapses secondary navigation into an accessible mobile menu on < 768px', async ({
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
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

      const box = await menuButton.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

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
