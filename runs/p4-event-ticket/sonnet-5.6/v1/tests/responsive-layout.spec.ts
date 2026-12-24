import { expect, test } from '@playwright/test';

test.describe('Responsive layout', () => {
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const viewport of viewports) {
    test(`has no horizontal overflow on ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');

      const overflowWidth = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflowWidth).toBe(0);
    });
  }

  test('collapses secondary navigation into a menu on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Calendars' })).toBeHidden();

    await page.getByRole('button', { name: 'Open menu' }).click();

    await expect(page.getByRole('menuitem', { name: 'Calendars' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Discover' })).toBeVisible();
  });
});
