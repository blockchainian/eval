import { expect, test } from '@playwright/test';

const mockApiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApi(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post(`${mockApiBaseUrl}/api/reset`);
  expect(response.ok()).toBeTruthy();
}

test.describe('Event Detail & Ticket Pass', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApi(request);
  });

  test.describe('Initial Render & Data Binding', () => {
    test('renders API-backed event details, community, hosts, attendees, and registration status', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: 'ARC 380' })).toBeVisible();
      await expect(page.getByText('37 Going')).toBeVisible();
      await expect(
        page.getByText('Elisha Tan, Ryan Teo and 35 others'),
      ).toBeVisible();
      await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
      await expect(page.getByText('Onur Ozer', { exact: true })).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'RubySG Meetups', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();
    });
  });

  test.describe('Ticket Modal & Calendar', () => {
    test('opens the ticket QR modal via the QR button, displays metadata, and closes with Escape', async ({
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
        dialog.getByRole('img', { name: /Ticket QR code/i }),
      ).toBeVisible();
      await expect(dialog.getByText('Alex Smith', { exact: true })).toBeVisible();
      await expect(dialog.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid .ics calendar file from GET /api/calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: /Add to Calendar/i });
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

  test.describe('Interactive Mutations', () => {
    test('toggles community subscription and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const subscribeButton = page.getByRole('button', {
        name: /Subscrib.*RubySG Meetups/i,
      });
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

      await subscribeButton.click();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /Subscrib.*RubySG Meetups/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel from Get Ready for the Event and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('radio', { name: /^SMS/i }).click();
      await expect(dialog).toBeHidden();
      await expect(
        page.getByText('Profile Complete · Reminder: SMS'),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByText('Profile Complete · Reminder: SMS'),
      ).toBeVisible();
    });

    test('validates and submits Invite a Friend', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Invite a Friend/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const emailInput = dialog.getByLabel(/Friend's email/i);
      await emailInput.fill('not-an-email');
      await dialog.getByRole('button', { name: /Send Invite/i }).click();
      await expect(dialog.getByRole('alert')).toContainText(
        /valid email address/i,
      );

      await emailInput.fill('friend@rubysg.dev');
      await dialog.getByRole('button', { name: /Send Invite/i }).click();
      await expect(dialog.getByRole('status')).toContainText(
        'friend@rubysg.dev',
      );
      await expect(dialog.getByText('friend@rubysg.dev', { exact: true })).toBeVisible();
    });

    test('validates and submits Contact the Host and Report Event', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Contact the Host/i }).click();
      const contactDialog = page.getByRole('dialog');
      await expect(contactDialog).toBeVisible();

      await contactDialog.getByRole('button', { name: /Send Message/i }).click();
      await expect(contactDialog.getByRole('alert')).toBeVisible();

      await contactDialog.getByLabel(/Message/i).fill('Is food provided?');
      await contactDialog.getByRole('button', { name: /Send Message/i }).click();
      await expect(contactDialog.getByRole('status')).toContainText(/sent/i);
      await page.keyboard.press('Escape');
      await expect(contactDialog).toBeHidden();

      await page.getByRole('button', { name: /Report Event/i }).click();
      const reportDialog = page.getByRole('dialog');
      await expect(reportDialog).toBeVisible();

      await reportDialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(reportDialog.getByRole('alert')).toBeVisible();

      await reportDialog.getByLabel(/Reason/i).fill('Incorrect map link');
      await reportDialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(reportDialog.getByRole('status')).toContainText(/submitted/i);
    });

    test('cancels registration with confirmation and restores via Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(page.getByText('37 Going')).toBeVisible();
      await page
        .getByRole('button', { name: /canceling your registration/i })
        .click();

      const confirmDialog = page.getByRole('dialog');
      await expect(confirmDialog).toBeVisible();
      await confirmDialog
        .getByRole('button', { name: /Confirm Cancel/i })
        .click();

      await expect(
        page.getByRole('heading', { name: /Registration Cancelled/i }),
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

  test.describe('Responsive Layout', () => {
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 834, height: 1194 },
      { name: 'mobile', width: 390, height: 844 },
    ];

    for (const viewport of viewports) {
      test(`has zero horizontal overflow at ${viewport.name} (${viewport.width}x${viewport.height})`, async ({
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

    test('collapses secondary navigation into an accessible menu on mobile and keeps task-first vertical order', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      await expect(
        page.getByRole('navigation', { name: 'Primary navigation' }),
      ).toBeHidden();

      const menuButton = page.getByRole('button', {
        name: /Open navigation menu/i,
      });
      await expect(menuButton).toBeVisible();

      const menuBox = await menuButton.boundingBox();
      expect(menuBox).not.toBeNull();
      expect(menuBox!.width).toBeGreaterThanOrEqual(44);
      expect(menuBox!.height).toBeGreaterThanOrEqual(44);

      await menuButton.click();
      const navDialog = page.getByRole('dialog');
      await expect(navDialog).toBeVisible();
      await expect(navDialog.getByRole('link', { name: 'Events' })).toBeVisible();
      await expect(
        navDialog.getByRole('link', { name: 'Calendars' }),
      ).toBeVisible();
      await expect(
        navDialog.getByRole('link', { name: 'Discover' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(navDialog).toBeHidden();

      const positions = await page.evaluate(() => {
        const title = document.getElementById('event-title');
        const about = document.getElementById('about-event');
        const community = document.getElementById('community');
        return {
          titleY: title?.getBoundingClientRect().top ?? 0,
          aboutY: about?.getBoundingClientRect().top ?? 0,
          communityY: community?.getBoundingClientRect().top ?? 0,
        };
      });

      expect(positions.titleY).toBeLessThan(positions.aboutY);
      expect(positions.aboutY).toBeLessThan(positions.communityY);
    });
  });
});
