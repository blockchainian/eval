import { expect, test } from '@playwright/test';

test.describe('Home page', () => {
  test('renders without server error', async ({ page }) => {
    const response = await page.goto('/');

    expect(response?.status()).toBeLessThan(500);
  });
});
