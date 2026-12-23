import { expect, test } from '@playwright/test';
import { createInitialStoreState } from '../mock-api/fixture';

const { event, ticket, viewer } = createInitialStoreState();
const apiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

test.beforeEach(async ({ request }) => {
  const reset = await request.post(`${apiBaseUrl}/api/reset`);
  expect(reset.ok()).toBe(true);
});

test.describe('Event details', () => {
  test('shows the schedule, community and confirmed registration', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.title })).toBeVisible();
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(event.venue.name) })).toHaveAttribute('href', event.venue.mapUrl);
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    await expect(page.getByRole('heading', { name: event.presentedBy.name })).toBeVisible();
    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByText(event.registration.confirmationMessage)).toBeVisible();
    await expect(page.getByText(viewer.clockDisplay)).toBeVisible();
  });
});

test.describe('Ticket and calendar', () => {
  test('opens and dismisses the ticket pass', async ({ page }) => {
    await page.goto('/');
    const ticketButton = page.getByRole('button', { name: 'Ticket QR Code' });
    await ticketButton.click();

    const pass = page.getByRole('dialog', { name: 'Ticket QR Code' });
    await expect(pass.getByRole('img', { name: 'Ticket QR code' })).toHaveAttribute('src', ticket.qrCodeImageUrl);
    await expect(pass.getByText(ticket.eventTitle)).toBeVisible();
    await expect(pass.getByText(ticket.attendeeName)).toBeVisible();
    await expect(pass.getByText(ticket.attendeeEmail)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(pass).toBeHidden();
    await expect(ticketButton).toBeFocused();
  });

  test('serves an iCalendar attachment through the download link', async ({ page, request }) => {
    await page.goto('/');
    const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const [download, response] = await Promise.all([
      page.waitForEvent('download'),
      request.get('/api/calendar'),
      calendarLink.click(),
    ]);
    expect(download.suggestedFilename()).toBe(`${event.slug}.ics`);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('text/calendar');
    const ics = await response.text();
    expect(ics).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0/);
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain(`SUMMARY:${event.title}\r\n`);
    expect(ics).toMatch(/END:VEVENT\r\nEND:VCALENDAR\r\n$/);
  });
});

test.describe('Responsive event layout', () => {
  for (const viewport of [
    { label: 'desktop', width: 1440, height: 900 },
    { label: 'tablet', width: 834, height: 1194 },
    { label: 'mobile', width: 390, height: 844 },
  ]) {
    test(`fits the ${viewport.label} viewport`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBe(0);
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    });
  }

  test('collapses mobile navigation and puts registration before community information', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menu = page.getByLabel('Menu', { exact: true });
    const mobileNavigation = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
    await expect(mobileNavigation).toBeHidden();
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(mobileNavigation.getByRole('link', { name: 'Discover' })).toBeVisible();

    const verticalOrder = await page.locator('main').evaluate((main) => {
      const selectors = ['img', '#event-title', '#registration-status', '#about-event', 'aside'];
      return selectors.map((selector) => main.querySelector(selector)!.getBoundingClientRect().top);
    });
    expect(verticalOrder).toEqual([...verticalOrder].sort((first, second) => first - second));
  });

  test('keeps the entire registration card above the desktop fold', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const registration = page.getByRole('region', { name: "You're In" });
    await expect(registration).toBeInViewport({ ratio: 1 });
  });
});
