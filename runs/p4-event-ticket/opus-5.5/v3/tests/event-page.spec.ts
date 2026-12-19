import { expect, test } from '@playwright/test';
import { fetchEvent, fetchViewer, getRegistrationCard, resetMockApi } from './helpers';

test.beforeEach(resetMockApi);

test.describe('Event page initial render', () => {
  test('binds event, viewer and registration data from the mock API', async ({ page }) => {
    const [event, viewer] = await Promise.all([fetchEvent(), fetchViewer()]);

    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    await expect(page.getByText(event.schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: event.venue.name })).toBeVisible();

    await expect(
      page.getByRole('heading', { name: `${event.going.totalCount} Going` }),
    ).toBeVisible();

    const hostedBy = page.getByRole('region', { name: 'Hosted By' });
    for (const host of event.hostedBy) {
      await expect(hostedBy.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(
      page.getByRole('link', { name: event.presentedBy.name, exact: true }),
    ).toBeVisible();

    await expect(page.getByRole('banner').getByRole('img', { name: viewer.name })).toBeVisible();

    await expect(
      getRegistrationCard(page).getByRole('heading', { name: "You're In" }),
    ).toBeVisible();
  });
});
