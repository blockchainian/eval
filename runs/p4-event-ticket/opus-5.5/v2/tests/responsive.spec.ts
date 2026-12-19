import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1194 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

async function measureOverflow(page: Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
}

test.describe('Responsive layout', () => {
  for (const viewport of VIEWPORTS) {
    test(`has no horizontal overflow on ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const { scrollWidth, clientWidth } = await measureOverflow(page);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }

  test.describe('desktop', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('shows primary navigation and the registration card above the fold', async ({ page }) => {
      await page.goto('/');

      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeHidden();

      const card = await page.getByRole('region', { name: 'Registration' }).boundingBox();
      expect(card).not.toBeNull();
      expect(card!.y + card!.height).toBeLessThanOrEqual(900);
    });
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('collapses secondary navigation into an accessible menu', async ({ page }) => {
      await page.goto('/');

      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      const trigger = page.getByRole('button', { name: 'Open navigation menu' });
      await expect(trigger).toBeVisible();
      await trigger.click();

      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      for (const label of ['Events', 'Calendars', 'Discover']) {
        await expect(menu.getByRole('menuitem', { name: label })).toBeVisible();
      }

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
    });

    test('orders content task-first', async ({ page }) => {
      await page.goto('/');

      const sections = [
        page.getByRole('img', { name: /cover/ }),
        page.getByRole('heading', { level: 1 }),
        page.getByRole('region', { name: 'Registration' }),
        page.getByRole('heading', { name: 'About Event' }),
        page.getByRole('region', { name: /^Presented by/ }),
        page.getByRole('heading', { name: 'Hosted By' }),
        page.getByRole('heading', { name: /Going$/ }),
        page.getByRole('button', { name: 'Contact the Host' }),
      ];

      const tops: number[] = [];
      for (const section of sections) {
        const box = await section.boundingBox();
        expect(box).not.toBeNull();
        tops.push(box!.y);
      }

      expect(tops).toEqual([...tops].sort((a, b) => a - b));
    });

    test('gives standalone controls at least a 44px tap target', async ({ page }) => {
      await page.goto('/');

      const undersized = await page.evaluate(() => {
        const controls = Array.from(
          document.querySelectorAll<HTMLElement>('header a, header button, main button, main a'),
        );

        return controls
          .filter((element) => {
            const style = getComputedStyle(element);
            const inline = element.closest('p, h3') !== null;

            return !inline && style.display !== 'none' && style.visibility !== 'hidden';
          })
          .map((element) => {
            const rect = element.getBoundingClientRect();

            return {
              label: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            };
          })
          .filter((control) => control.width > 0 && (control.width < 44 || control.height < 44));
      });

      expect(undersized).toEqual([]);
    });
  });
});
