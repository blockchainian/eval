import { expect, openEventPage, test } from '../support/event-test';

test.describe('Event page initial render', () => {
  test('binds the API-backed event and registration content', async ({ page }) => {
    await openEventPage(page);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ruby SG November Meetup');
    await expect(page.getByText('Wednesday, November 13')).toBeVisible();
    await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
    await expect(page.getByText('ARC 380', { exact: true })).toBeVisible();
    await expect(page.getByText('37 Going')).toBeVisible();
    await expect(page.getByText('Elisha Tan, Ryan Teo and 35 others')).toBeVisible();
    await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(page.getByText('Onur Ozer', { exact: true })).toBeVisible();
    await expect(page.getByText('RubySG Meetups', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
  });
});
