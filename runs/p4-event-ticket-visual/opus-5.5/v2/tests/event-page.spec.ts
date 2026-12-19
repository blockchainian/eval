import { expect, test } from '@playwright/test';
import { readEvent, readTicket, resetMockApi } from './support/mock-api';

test.describe('Event detail page', () => {
  test.beforeEach(async ({ request }) => {
    await resetMockApi(request);
  });

  test.describe('initial render and data binding', () => {
    test('renders the event header, schedule and venue from the API', async ({ page, request }) => {
      const event = await readEvent(request);

      await page.goto('/');

      await expect(page.getByRole('heading', { level: 1, name: event.title })).toBeVisible();
      await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
      await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
      await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute('href', event.venue.mapUrl);
      await expect(
        page.getByRole('paragraph').filter({ hasText: new RegExp(`^${event.venue.city}$`) }),
      ).toBeVisible();
      await expect(page.getByRole('img', { name: `${event.title} cover` })).toBeVisible();
    });

    test('renders the community, hosts and attendees from the API', async ({ page, request }) => {
      const event = await readEvent(request);

      await page.goto('/');

      await expect(page.getByRole('link', { name: event.presentedBy.name, exact: true })).toBeVisible();
      await expect(page.getByText(event.presentedBy.description)).toBeVisible();
      for (const host of event.hostedBy) {
        await expect(page.getByText(host.name, { exact: true }).first()).toBeVisible();
      }
      await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
      await expect(page.getByText(event.going.summaryText)).toBeVisible();
      await expect(page.getByRole('list', { name: 'Featured attendees' }).getByRole('img')).toHaveCount(
        event.going.featured.length,
      );
    });

    test('shows the confirmed registration state', async ({ page, request }) => {
      const event = await readEvent(request);

      await page.goto('/');

      const card = page.getByRole('region', { name: "You're In" });
      await expect(card).toBeVisible();
      await expect(card).toContainText(event.registration.confirmationMessage);
      await expect(card).toContainText(event.schedule.startsInLabel);
      await expect(card).toContainText(event.registration.readiness.summary);
    });

    test('renders the about section blocks', async ({ page, request }) => {
      const event = await readEvent(request);

      await page.goto('/');

      const about = page.getByRole('region', { name: event.about.heading });
      for (const block of event.about.blocks) {
        const text = block.segments.map((segment: { text: string }) => segment.text).join('');
        await expect(about).toContainText(text);
      }
    });
  });

  test.describe('ticket modal', () => {
    test('opens from the QR button, shows the pass and closes with Escape', async ({ page, request }) => {
      const ticket = await readTicket(request);

      await page.goto('/');
      await page.getByRole('button', { name: /QR/ }).click();

      const dialog = page.getByRole('dialog', { name: ticket.eventTitle });
      await expect(dialog).toBeVisible();

      const qrImage = dialog.getByRole('img', { name: /QR code/ });
      await expect(qrImage).toBeVisible();
      await expect.poll(() => qrImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      await expect(dialog).toContainText(ticket.attendeeName);
      await expect(dialog).toContainText(ticket.attendeeEmail);

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  });

  test.describe('add to calendar', () => {
    test('links to the calendar route which serves a valid .ics file', async ({ page, request }) => {
      const event = await readEvent(request);

      await page.goto('/');
      const link = page.getByRole('link', { name: 'Add to Calendar' });
      await expect(link).toHaveAttribute('href', '/api/calendar');

      const response = await request.get('/api/calendar');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/calendar');
      expect(response.headers()['content-disposition']).toContain('.ics');

      const body = await response.text();
      expect(body.startsWith('BEGIN:VCALENDAR')).toBeTruthy();
      expect(body).toContain('BEGIN:VEVENT');
      expect(body).toContain(`SUMMARY:${event.title}`);
      expect(body.trimEnd().endsWith('END:VCALENDAR')).toBeTruthy();
    });

    test('downloads the .ics file when clicked', async ({ page }) => {
      await page.goto('/');

      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('link', { name: 'Add to Calendar' }).click();
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toMatch(/\.ics$/);
    });
  });
});
