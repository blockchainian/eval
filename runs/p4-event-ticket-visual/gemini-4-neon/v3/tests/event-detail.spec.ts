import { expect, test, type APIRequestContext } from '@playwright/test';

const mockApiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApi(request: APIRequestContext) {
  const response = await request.post(`${mockApiBaseUrl}/api/reset`);
  expect(response.ok()).toBe(true);
}

test.describe('Event detail page', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test.afterAll(async ({ request }) => {
    await resetMockApi(request);
  });

  test.describe('Initial render and API data binding', () => {
    test('renders event header, schedule, venue, community, hosts, attendees, registration, and about section', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(page.getByText('Featured in')).toBeVisible();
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
      await expect(page.getByText('Profile Complete · Reminder: Email')).toBeVisible();

      await expect(
        page.getByRole('heading', { level: 2, name: 'RubySG Meetups' }),
      ).toBeVisible();
      await expect(page.getByText('Ted Johansson').first()).toBeVisible();
      await expect(page.getByText('Onur Ozer')).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
      await expect(
        page.getByText('Elisha Tan, Ryan Teo and 35 others'),
      ).toBeVisible();

      await expect(
        page.getByRole('heading', { level: 2, name: 'About Event' }),
      ).toBeVisible();
      await expect(
        page.getByText('Build and deploy a Rails 8 app in under 30 mins'),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'The One Person Framework' }),
      ).toBeVisible();
    });
  });

  test.describe('Ticket QR modal and calendar export', () => {
    test('opens the ticket QR modal, shows QR and attendee metadata, and closes on Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrButton = page.getByRole('button', { name: /QR|ticket/i }).first();
      await qrButton.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole('heading', { name: 'Ruby SG November Meetup' }),
      ).toBeVisible();
      await expect(
        dialog.getByRole('img', { name: /QR code/i }),
      ).toBeVisible();
      await expect(dialog.getByText('Alex Smith')).toBeVisible();
      await expect(
        dialog.getByText('alexsmith.mobbin+1@gmail.com'),
      ).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid ICS file from GET /api/calendar linked by Add to Calendar', async ({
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

  test.describe('Interactive mutations and validation', () => {
    test('persists community subscription toggle across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const subscribeButton = page.getByRole('button', {
        name: /Subscribe to RubySG Meetups/i,
      });
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

      await subscribeButton.click();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel via Get Ready for the Event dialog and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('radio', { name: /SMS/i }).check();
      await dialog.getByRole('button', { name: 'Save Preference' }).click();

      await expect(dialog).toBeHidden();
      await expect(page.getByText('Profile Complete · Reminder: SMS')).toBeVisible();

      await page.reload();
      await expect(page.getByText('Profile Complete · Reminder: SMS')).toBeVisible();
    });

    test('validates and persists Invite a Friend submissions', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const emailInput = dialog.getByLabel("Friend's Email");
      await emailInput.fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/valid email/i);

      await emailInput.fill('jamie@example.com');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();
      await expect(dialog.getByRole('status')).toContainText('jamie@example.com');
      await expect(dialog.getByText('jamie@example.com', { exact: true })).toBeVisible();

      await page.reload();
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      await expect(
        page.getByRole('dialog').getByText('jamie@example.com', { exact: true }),
      ).toBeVisible();
    });

    test('validates and submits Contact the Host and Report Event dialogs', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Contact the Host' }).click();
      let dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/enter a message/i);

      await dialog.getByLabel('Message').fill('Will there be vegetarian pizza?');
      await dialog.getByRole('button', { name: 'Send Message' }).click();
      await expect(dialog.getByRole('status')).toContainText(/message has been sent/i);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await page.getByRole('button', { name: 'Report Event' }).click();
      dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/describe the reason/i);

      await dialog.getByLabel('Reason').fill('Duplicate meetup listing');
      await dialog.getByRole('button', { name: 'Submit Report' }).click();
      await expect(dialog.getByRole('status')).toContainText(/report has been received/i);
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
        page.getByRole('heading', { level: 2, name: 'Registration Cancelled' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Register Again' }),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { level: 2, name: 'Registration Cancelled' }),
      ).toBeVisible();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(
        page.getByRole('heading', { level: 2, name: "You're In" }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { level: 2, name: "You're In" }),
      ).toBeVisible();
    });
  });

  test.describe('Responsive layout', () => {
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
          return (
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
          );
        });
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    test('collapses secondary navigation into an accessible menu and maintains task-first order on mobile', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');

      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      const menuButton = page.getByRole('button', {
        name: 'Open navigation menu',
      });
      await expect(menuButton).toBeVisible();

      const menuBox = await menuButton.boundingBox();
      expect(menuBox?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(menuBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      await menuButton.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Events' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Calendars' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Discover' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      const coverBox = await page
        .getByRole('img', { name: 'Ruby SG November Meetup' })
        .boundingBox();
      const titleBox = await page
        .getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' })
        .boundingBox();
      const regBox = await page
        .getByRole('heading', { level: 2, name: "You're In" })
        .boundingBox();
      const aboutBox = await page
        .getByRole('heading', { level: 2, name: 'About Event' })
        .boundingBox();
      const communityBox = await page
        .getByRole('heading', { level: 2, name: 'RubySG Meetups' })
        .boundingBox();

      expect(coverBox!.y).toBeLessThan(titleBox!.y);
      expect(titleBox!.y).toBeLessThan(regBox!.y);
      expect(regBox!.y).toBeLessThan(aboutBox!.y);
      expect(aboutBox!.y).toBeLessThan(communityBox!.y);
    });
  });
});
