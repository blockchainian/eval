import { expect, test } from './fixtures';

const EVENT_TITLE = 'Ruby SG November Meetup';
const ATTENDEE_EMAIL = 'alexsmith.mobbin+1@gmail.com';

test.describe('Event page', () => {
  test.describe('initial render', () => {
    test('binds event, hosts, community, attendance and registration data from the API', async ({ page }) => {
      const response = await page.goto('/');
      expect(response?.status()).toBe(200);

      await expect(page.getByRole('heading', { level: 1, name: EVENT_TITLE })).toBeVisible();
      await expect(page.getByText('Wednesday, November 13', { exact: true })).toBeVisible();
      await expect(page.getByText('6:30 PM - 8:30 PM GMT+8', { exact: true })).toBeVisible();
      const venueLink = page.getByRole('link', { name: /ARC 380/ });
      await expect(venueLink).toBeVisible();
      const venue = page.getByRole('definition').filter({ has: venueLink });
      await expect(venue.getByText('Singapore', { exact: true })).toBeVisible();

      const going = page.getByRole('region', { name: '37 Going' });
      await expect(going.getByRole('heading', { name: '37 Going' })).toBeVisible();
      await expect(going.getByText('Elisha Tan, Ryan Teo and 35 others')).toBeVisible();

      const hosts = page.getByRole('region', { name: 'Hosted By' });
      await expect(hosts.getByText('Ted Johansson', { exact: true })).toBeVisible();
      await expect(hosts.getByText('Onur Ozer', { exact: true })).toBeVisible();

      const community = page.getByRole('region', { name: 'Presented by' });
      await expect(community.getByRole('link', { name: 'RubySG Meetups', exact: true })).toBeVisible();

      const registration = page.getByRole('region', { name: "You're In" });
      await expect(registration.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(registration).toContainText(`A confirmation email has been sent to ${ATTENDEE_EMAIL}.`);
    });
  });

  test.describe('ticket modal', () => {
    test('shows the loaded QR code and attendee details, and closes with Escape', async ({ page }) => {
      await page.goto('/');

      await page.getByRole('button', { name: 'Show ticket QR code' }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      const qrImage = dialog.getByRole('img', { name: `Ticket QR code for ${EVENT_TITLE}` });
      await expect(qrImage).toBeVisible();
      await expect
        .poll(() => qrImage.evaluate((image: HTMLImageElement) => (image.complete ? image.naturalWidth : 0)))
        .toBeGreaterThan(0);
      await expect(dialog.getByText('Alex Smith', { exact: true })).toBeVisible();
      await expect(dialog.getByText(ATTENDEE_EMAIL, { exact: true })).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  });

  test.describe('calendar', () => {
    test('serves a valid .ics file from GET /api/calendar', async ({ request }) => {
      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);

      const headers = response.headers();
      expect(headers['content-type']).toContain('text/calendar');
      expect(headers['content-disposition']).toContain('.ics');

      const body = await response.text();
      expect(body.startsWith('BEGIN:VCALENDAR')).toBe(true);
      expect(body).toContain(`SUMMARY:${EVENT_TITLE}`);
    });

    test('downloads the .ics file from the Add to Calendar link', async ({ page }) => {
      await page.goto('/');

      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('link', { name: 'Add to Calendar' }).click();
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toMatch(/\.ics$/);
    });
  });
});
