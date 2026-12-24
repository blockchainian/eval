import { expect, test } from '@playwright/test';
import { openHome } from './support';

const viewports = [
  { width: 1440, height: 900 },
  { width: 834, height: 1194 },
  { width: 390, height: 844 },
];

test.describe('Navigation', () => {
  for (const viewport of viewports) {
    test(`has no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openHome(page);

      const overflowWidth = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

      expect(overflowWidth).toBe(0);
    });
  }

  test('collapses the secondary navigation into a menu on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openHome(page);
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

    await page.getByRole('button', { name: 'Open menu' }).click();

    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem')).toHaveText(['Events', 'Calendars', 'Discover', 'Create Event']);
  });
});
