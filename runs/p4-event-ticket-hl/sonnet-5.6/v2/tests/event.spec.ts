import { expect, test } from '@playwright/test';
import { openHome } from './support';

test.describe('Event detail', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('renders API-backed event content', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Ruby SG November Meetup' })).toBeVisible();
    await expect(page.getByText('Wednesday, November 13')).toBeVisible();
    await expect(page.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
    await expect(page.getByRole('link', { name: 'ARC 380' })).toBeVisible();
    await expect(page.getByText('37 Going')).toBeVisible();
    await expect(page.getByRole('link', { name: /RubySG Meetups/ }).first()).toBeVisible();
    await expect(page.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
  });
});
