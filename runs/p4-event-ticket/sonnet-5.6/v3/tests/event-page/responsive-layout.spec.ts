import { expect, openEventPage, test } from '../support/event-test';

const mobileViewport = { width: 390, height: 844 };

const viewports = [
  { label: 'desktop', width: 1440, height: 900 },
  { label: 'tablet', width: 834, height: 1194 },
  { label: 'mobile', ...mobileViewport },
];

test.describe('Responsive layout', () => {
  for (const { label, width, height } of viewports) {
    test(`has no horizontal overflow on ${label}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openEventPage(page);

      const overflowWidth = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflowWidth).toBeLessThanOrEqual(0);
    });
  }

  test.describe('on mobile', () => {
    test.use({ viewport: mobileViewport });

    test('collapses secondary navigation into a menu', async ({ page }) => {
      await openEventPage(page);
      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      await page.getByRole('button', { name: 'Open menu' }).click();
      const mobileNavigation = page.getByRole('navigation', { name: 'Mobile' });

      for (const linkName of ['Events', 'Calendars', 'Discover', 'Create Event']) {
        await expect(mobileNavigation.getByRole('link', { name: linkName })).toBeVisible();
      }

      await page.keyboard.press('Escape');
      await expect(mobileNavigation).toBeHidden();
    });

    test('stacks sections in task-first order', async ({ page }) => {
      await openEventPage(page);
      const orderedSections = [
        page.locator('img[src*="event-cover"]').first(),
        page.getByRole('heading', { level: 1 }),
        page.getByRole('heading', { name: 'You’re In' }),
        page.getByText('About Event', { exact: true }),
        page.getByText('Hosted By', { exact: true }),
      ];

      const sectionTops: number[] = [];
      for (const section of orderedSections) {
        const sectionBox = await section.boundingBox();
        sectionTops.push(sectionBox!.y);
      }

      expect(sectionTops).toEqual([...sectionTops].sort((first, second) => first - second));
    });
  });
});
