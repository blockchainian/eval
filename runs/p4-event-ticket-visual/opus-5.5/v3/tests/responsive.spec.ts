import { expect, test } from './fixtures';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1194 },
  { name: 'mobile', width: 390, height: 844 },
];

const MIN_TAP_TARGET = 44;

test.describe('Responsive layout', () => {
  for (const viewport of VIEWPORTS) {
    test.describe(`${viewport.name} ${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      test('has no horizontal overflow', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      });
    });
  }

  test.describe('mobile 390x844', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test.beforeEach(async ({ page }) => {
      await page.goto('/');
    });

    test('collapses primary navigation into an accessible menu', async ({ page }) => {
      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      await page.getByRole('button', { name: 'Open navigation menu' }).click();

      for (const label of ['Events', 'Calendars', 'Discover']) {
        await expect(page.getByRole('menuitem', { name: label })).toBeVisible();
      }
    });

    test('gives every visible header and main control a 44x44 tap target', async ({ page }) => {
      const undersized = await page.evaluate((minSize) => {
        const controls = document.querySelectorAll<HTMLElement>(
          'header :is(button, a), main :is(button, a)',
        );

        return Array.from(controls)
          .filter((control) => !control.closest('[aria-labelledby="about-heading"] p'))
          .filter((control) => control.checkVisibility())
          .map((control) => {
            const { width, height } = control.getBoundingClientRect();
            const label = control.getAttribute('aria-label') ?? control.textContent?.trim() ?? control.tagName;
            return { label, width: Math.round(width), height: Math.round(height) };
          })
          .filter(({ width, height }) => width < minSize || height < minSize);
      }, MIN_TAP_TARGET);

      expect(undersized).toEqual([]);
    });
  });
});
