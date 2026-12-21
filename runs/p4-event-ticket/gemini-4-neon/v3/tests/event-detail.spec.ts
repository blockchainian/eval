import { expect, test } from '@playwright/test';

const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

async function resetMockApi(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post(`${mockApiUrl}/api/reset`);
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
      await expect(page.getByText('Singapore').first()).toBeVisible();

      await expect(page.getByText('RubySG Meetups')).toBeVisible();
      await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
      await expect(page.getByText('Onur Ozer', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Onur Ozer on X' })).toHaveAttribute(
        'href',
        'https://x.com/onurozer',
      );

      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
      await expect(
        page.getByText('Elisha Tan, Ryan Teo and 35 others'),
      ).toBeVisible();

      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(page.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();
      await expect(
        page.getByText('Profile Complete · Reminder: Email'),
      ).toBeVisible();

      await expect(page.getByRole('heading', { name: 'About Event' })).toBeVisible();
      await expect(
        page.getByText('Build and deploy a Rails 8 app in under 30 mins'),
      ).toBeVisible();
      const doctrineLink = page.getByRole('link', {
        name: 'The One Person Framework',
      });
      await expect(doctrineLink).toHaveAttribute(
        'href',
        'https://rubyonrails.org/doctrine',
      );
      await expect(doctrineLink).toHaveAttribute('target', '_blank');
    });
  });

  test.describe('Ticket Modal & Calendar', () => {
    test('opens the Ticket QR Code modal, displays QR image and metadata, and closes with Escape', async ({
      page,
    }) => {
      await page.goto('/');

      const qrButton = page.getByRole('button', { name: /qr|ticket/i });
      await qrButton.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('Ruby SG November Meetup')).toBeVisible();
      await expect(dialog.getByText('Alex Smith')).toBeVisible();
      await expect(dialog.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();

      const qrImage = dialog.locator('img').first();
      await expect(qrImage).toBeVisible();
      await expect
        .poll(() =>
          qrImage.evaluate((img: HTMLImageElement) =>
            img.complete ? img.naturalWidth : 0,
          ),
        )
        .toBeGreaterThan(0);

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('serves a valid .ics calendar download from Add to Calendar', async ({
      page,
      request,
    }) => {
      await page.goto('/');

      const calendarLink = page.getByRole('link', { name: /Add to Calendar/i });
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
    test('toggles community subscription and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      const toggleButton = page.getByRole('button', {
        name: /subscrib/i,
      });
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'true');

      await toggleButton.click();
      await expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(
        page.getByRole('button', { name: /subscrib/i }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    test('updates reminder channel and persists across reload', async ({
      page,
    }) => {
      await page.goto('/');

      await page.getByRole('button', { name: /Get Ready for the Event/i }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog.getByLabel('SMS').check();
      await dialog.getByRole('button', { name: /Save/i }).click();

      await expect(dialog).toBeHidden();
      await expect(
        page.getByText('Profile Complete · Reminder: SMS'),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByText('Profile Complete · Reminder: SMS'),
      ).toBeVisible();
    });

    test('validates and submits invite friend, contact host, and report event forms', async ({
      page,
    }) => {
      await page.goto('/');

      // Invite a Friend
      await page.getByRole('button', { name: /Invite a Friend/i }).click();
      let dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByLabel(/email/i).fill('not-an-email');
      await dialog.getByRole('button', { name: /Send Invite/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel(/email/i).fill('friend@example.com');
      await dialog.getByRole('button', { name: /Send Invite/i }).click();
      await expect(dialog.getByRole('status')).toContainText(
        'Invitation sent to friend@example.com.',
      );
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      // Contact the Host
      await page.getByRole('button', { name: /Contact the Host/i }).click();
      dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: /Send Message/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByRole('textbox').fill('Looking forward to the Rails 8 talk!');
      await dialog.getByRole('button', { name: /Send Message/i }).click();
      await expect(dialog.getByText(/message has been sent/i)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      // Report Event
      await page.getByRole('button', { name: /Report Event/i }).click();
      dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByRole('textbox').fill('Testing event report workflow.');
      await dialog.getByRole('button', { name: /Submit Report/i }).click();
      await expect(dialog.getByText(/report has been submitted/i)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('cancels registration with confirmation and restores via Register Again', async ({
      page,
    }) => {
      await page.goto('/');

      await page
        .getByRole('button', { name: /canceling your registration/i })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      await dialog
        .getByRole('button', { name: /Confirm Cancellation|Cancel Registration/i })
        .click();

      await expect(
        page.getByRole('heading', { name: 'Registration Canceled' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Registration Canceled' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();

      await page.getByRole('button', { name: /Register Again/i }).click();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();

      await page.reload();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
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

        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(hasOverflow).toBe(false);

        if (viewport.name === 'desktop') {
          const registrationHeading = page.getByRole('heading', {
            name: "You're In",
          });
          const box = await registrationHeading.boundingBox();
          expect(box).not.toBeNull();
          expect((box?.y ?? 9999) + (box?.height ?? 0)).toBeLessThan(900);
        }

        if (viewport.name === 'mobile') {
          await expect(
            page.getByRole('navigation', { name: 'Primary' }),
          ).toBeHidden();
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
          await expect(
            mobileDialog.getByRole('link', { name: 'Create Event' }),
          ).toBeVisible();
          await page.keyboard.press('Escape');
        }
      });
    }
  });
});
