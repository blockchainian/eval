import { expect, test, type APIRequestContext } from '@playwright/test';

const mockApiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApi(request: APIRequestContext): Promise<void> {
  const response = await request.post(`${mockApiBaseUrl}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event Detail & Ticket Pass', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApi(request);
  });

  test.describe('Initial Render & Data Binding', () => {
    test('renders API-backed event, community, hosts, attendees, and registration state', async ({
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

  test.describe('Ticket Modal & Calendar', () => {
    test('opens the ticket QR modal via QR button, shows pass details, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrTrigger = page.getByRole('button', { name: /QR/i });
      await qrTrigger.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(
        dialog.getByRole('img', { name: /Ticket QR code/i }),
      ).toBeVisible();
      await expect(
        dialog.getByText('Alex Smith', { exact: true }),
      ).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com'),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid ICS calendar file from GET /api/calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');
      expect(response.headers()['content-disposition']).toContain('.ics');

      const body = await response.text();
      expect(body).toContain('BEGIN:VCALENDAR');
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

      await page
        .getByRole('button', { name: /Get Ready for the Event/i })
        .click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByLabel(/SMS/i).check();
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

    test('validates and submits invite friend, contact host, and report event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      // Invite friend: invalid then valid
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog');
      await inviteDialog.getByLabel("Friend's email").fill('not-an-email');
      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(inviteDialog.getByRole('alert')).toContainText(
        'valid email',
      );

      await inviteDialog
        .getByLabel("Friend's email")
        .fill('friend@rubysg.dev');
      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(inviteDialog.getByRole('status')).toContainText(
        'friend@rubysg.dev',
      );
      await page.keyboard.press('Escape');
      await expect(inviteDialog).toBeHidden();

      // Contact host: empty validation then valid submission
      await page.getByRole('button', { name: 'Contact the Host' }).click();
      const contactDialog = page.getByRole('dialog');
      await contactDialog
        .getByRole('button', { name: 'Send Message' })
        .click();
      await expect(contactDialog.getByRole('alert')).toContainText(
        'enter a message',
      );

      await contactDialog
        .getByLabel('Message')
        .fill('Will dinner be provided at the meetup?');
      await contactDialog
        .getByRole('button', { name: 'Send Message' })
        .click();
      await expect(contactDialog.getByRole('status')).toContainText(
        'message has been sent',
      );
      await contactDialog.getByRole('button', { name: 'Done' }).click();
      await expect(contactDialog).toBeHidden();

      // Report event: empty validation then valid submission
      await page.getByRole('button', { name: 'Report Event' }).click();
      const reportDialog = page.getByRole('dialog');
      await reportDialog
        .getByRole('button', { name: 'Submit Report' })
        .click();
      await expect(reportDialog.getByRole('alert')).toContainText('reason');

      await reportDialog
        .getByLabel('Reason')
        .fill('Testing event report submission.');
      await reportDialog
        .getByRole('button', { name: 'Submit Report' })
        .click();
      await expect(reportDialog.getByRole('status')).toContainText(
        'report has been submitted',
      );
      await reportDialog.getByRole('button', { name: 'Done' }).click();
      await expect(reportDialog).toBeHidden();
    });

    test('cancels registration after confirmation and restores via Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await page
        .getByRole('button', { name: 'canceling your registration' })
        .click();

      const confirmDialog = page.getByRole('dialog');
      await expect(confirmDialog).toBeVisible();
      await confirmDialog
        .getByRole('button', { name: 'Confirm Cancel' })
        .click();

      await expect(confirmDialog).toBeHidden();
      await expect(
        page.getByRole('heading', { name: 'Registration Cancelled' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: '36 Going' }),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Registration Cancelled' }),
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

  test.describe('Responsive Layout', () => {
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 834, height: 1194 },
      { name: 'mobile', width: 390, height: 844 },
    ] as const;

    for (const vp of viewports) {
      test(`has zero horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto('/');

        const hasOverflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth
          );
        });
        expect(hasOverflow).toBe(false);
      });
    }

    test('collapses secondary navigation into an accessible menu on mobile and keeps task-first vertical order', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      const desktopNav = page.getByRole('navigation', { name: 'Primary' });
      await expect(desktopNav).toBeHidden();

      const menuButton = page.getByRole('button', {
        name: 'Open navigation menu',
      });
      await expect(menuButton).toBeVisible();

      const menuBox = await menuButton.boundingBox();
      expect(menuBox?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(menuBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      await menuButton.click();
      const mobileNav = page.getByRole('navigation', { name: 'Mobile' });
      await expect(mobileNav).toBeVisible();
      await expect(mobileNav.getByRole('link', { name: 'Events' })).toBeVisible();
      await expect(
        mobileNav.getByRole('link', { name: 'Calendars' }),
      ).toBeVisible();
      await expect(
        mobileNav.getByRole('link', { name: 'Discover' }),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(mobileNav).toBeHidden();

      const coverY =
        (
          await page
            .getByRole('img', { name: 'Ruby SG November Meetup' })
            .boundingBox()
        )?.y ?? 0;
      const titleY =
        (
          await page
            .getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' })
            .boundingBox()
        )?.y ?? 0;
      const regY =
        (
          await page
            .getByRole('heading', { name: "You're In" })
            .boundingBox()
        )?.y ?? 0;
      const aboutY =
        (
          await page
            .getByRole('heading', { name: 'About Event' })
            .boundingBox()
        )?.y ?? 0;
      const hostsY =
        (
          await page
            .getByRole('heading', { name: 'Hosted By' })
            .boundingBox()
        )?.y ?? 0;

      expect(coverY).toBeLessThan(titleY);
      expect(titleY).toBeLessThan(regY);
      expect(regY).toBeLessThan(aboutY);
      expect(aboutY).toBeLessThan(hostsY);
    });
  });
});
