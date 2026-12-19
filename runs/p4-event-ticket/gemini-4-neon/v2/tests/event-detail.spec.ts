import { expect, test, type APIRequestContext } from '@playwright/test';

const mockApiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApi(request: APIRequestContext) {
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
    test('renders API-backed event, community, host, attendee, and registration data', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Wednesday, November 13')).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
      await expect(page.getByRole('link', { name: /ARC 380/ })).toBeVisible();
      await expect(page.getByText('Singapore', { exact: true }).first()).toBeVisible();

      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(
        page.getByText('Ted Johansson', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Onur Ozer')).toBeVisible();
      await expect(
        page.getByRole('heading', { name: '37 Going' }),
      ).toBeVisible();
      await expect(
        page.getByText('Elisha Tan, Ryan Teo and 35 others'),
      ).toBeVisible();

      await expect(
        page.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByText('4h 34m')).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'About Event' }),
      ).toBeVisible();
      await expect(
        page.getByText('Build and deploy a Rails 8 app in under 30 mins'),
      ).toBeVisible();
    });
  });

  test.describe('Ticket Modal & Calendar', () => {
    test('opens Ticket QR Code pass modal, renders QR and metadata, and closes on Escape', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Ticket QR Code/i }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
      ).toBeVisible();

      const qrImage = dialog.getByRole('img', {
        name: /Check-in QR code for Ruby SG November Meetup/i,
      });
      await expect(qrImage).toBeVisible();
      await expect(
        dialog.getByText('Alex Smith', { exact: true }),
      ).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com'),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid .ics calendar download from GET /api/calendar', async ({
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
      expect(body).toContain('SUMMARY:Ruby SG November Meetup');
      expect(body).toContain('END:VCALENDAR');
    });
  });

  test.describe('Interactive Mutations', () => {
    test('toggles community subscription and persists across reloads', async ({
      page,
    }) => {
      await page.goto('/');

      const toggleButton = page.getByRole('button', {
        name: /Subscribe.*RubySG Meetups/i,
      });
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'true');

      await toggleButton.click();
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /Subscribe.*RubySG Meetups/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel and persists across reloads', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('radio', { name: /SMS/i }).check();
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

    test('validates and submits friend invitations', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByLabel("Friend's email").fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('alert')).toContainText(
        'Please enter a valid email address.',
      );

      await dialog.getByLabel("Friend's email").fill('friend@ruby.sg');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('status')).toContainText(
        'Invitation sent to friend@ruby.sg.',
      );
    });

    test('validates and submits Contact the Host and Report Event forms', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Contact the Host' }).click();
      const contactDialog = page.getByRole('dialog');
      await expect(contactDialog).toBeVisible();

      await contactDialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(contactDialog.getByRole('alert')).toContainText(
        'Please enter a message for the host.',
      );

      await contactDialog
        .getByLabel('Message')
        .fill('Is there bicycle parking near ARC 380?');
      await contactDialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(contactDialog.getByRole('status')).toContainText(
        'Your message has been sent to the host.',
      );

      await page.keyboard.press('Escape');
      await expect(contactDialog).toBeHidden();

      await page.getByRole('button', { name: 'Report Event' }).click();
      const reportDialog = page.getByRole('dialog');
      await expect(reportDialog).toBeVisible();

      await reportDialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(reportDialog.getByRole('alert')).toContainText(
        'Please provide a reason for reporting this event.',
      );

      await reportDialog
        .getByLabel('Reason')
        .fill('Venue details need an updated room number.');
      await reportDialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(reportDialog.getByRole('status')).toContainText(
        'Your report has been submitted.',
      );
    });

    test('cancels registration with confirmation and restores it via Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();

      await page
        .getByRole('button', { name: 'canceling your registration' })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Confirm Cancel' }).click();
      await expect(dialog).toBeHidden();

      await expect(
        page.getByRole('heading', { name: 'Registration Canceled' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Registration Canceled' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(
        page.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
    });
  });

  test.describe('Responsive Layout', () => {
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

        const overflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
          );
        });

        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    test('keeps registration card visible above the fold on desktop (1440x900)', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');

      const registrationSection = page.getByRole('region', {
        name: 'Registration status',
      });
      await expect(registrationSection).toBeVisible();

      const box = await registrationSection.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(900);
    });

    test('collapses secondary navigation into an accessible menu on mobile (390x844)', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      await expect(
        page.getByRole('navigation', { name: 'Primary navigation' }),
      ).toBeHidden();

      const menuTrigger = page.getByRole('button', {
        name: 'Open navigation menu',
      });
      await expect(menuTrigger).toBeVisible();

      const triggerBox = await menuTrigger.boundingBox();
      expect(triggerBox).not.toBeNull();
      expect(triggerBox!.width).toBeGreaterThanOrEqual(44);
      expect(triggerBox!.height).toBeGreaterThanOrEqual(44);

      await menuTrigger.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('link', { name: 'Events' }),
      ).toBeVisible();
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
