import { expect, test } from '@playwright/test';
import { fetchEvent, resetMockApi } from './support/mock-api';

test.describe('Event page', () => {
  test.beforeEach(async () => {
    await resetMockApi();
  });

  test('renders the event details from the API', async ({ page }) => {
    const event = await fetchEvent();

    await page.goto('/');

    // Header
    await expect(page.getByRole('heading', { level: 1, name: event.title })).toBeVisible();

    // Schedule, venue, community, hosts and attendee count
    const expectedTexts = [
      event.schedule.displayDate,
      event.schedule.displayTimeRange,
      event.venue.name,
      event.presentedBy.name,
      ...event.hostedBy.map((host) => host.name),
      `${event.going.totalCount} Going`,
      event.going.summaryText,
    ];
    for (const expectedText of expectedTexts) {
      const matchingText = page.getByText(expectedText, { exact: true });
      await expect(matchingText.filter({ visible: true }).first()).toBeVisible();
    }

    // Registration
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
  });
});
