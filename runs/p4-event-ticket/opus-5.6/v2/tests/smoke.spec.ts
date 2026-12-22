import { expect, test } from './support/fixtures';

test.describe('Home page', () => {
  test('loads without server or uncaught client errors', async ({ page }) => {
    const uncaughtErrors: string[] = [];
    page.on('pageerror', (error) => uncaughtErrors.push(error.message));

    const response = await page.goto('/', { waitUntil: 'networkidle' });

    expect(response?.status()).toBe(200);
    expect(uncaughtErrors).toEqual([]);
  });
});
