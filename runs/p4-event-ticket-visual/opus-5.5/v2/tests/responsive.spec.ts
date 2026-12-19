import { expect, test } from '@playwright/test';
import { resetMockApi } from './support/mock-api';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1194 },
  { name: 'mobile', width: 390, height: 844 },
];

test.describe('Responsive layout', () => {
  test.beforeAll(async ({ request }) => {
    await resetMockApi(request);
  });

  for (const viewport of VIEWPORTS) {
    test(`has no horizontal overflow on ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('collapses secondary navigation into an accessible menu', async ({ page }) => {
      await page.goto('/');

      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      const trigger = page.getByRole('button', { name: 'Open navigation menu' });
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await trigger.click();

      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await expect(menu.getByRole('menuitem')).toHaveText(['Events', 'Calendars', 'Discover', 'Create Event']);

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
    });

    test('keeps a task-first vertical order', async ({ page }) => {
      await page.goto('/');

      const sections = [
        page.getByRole('img', { name: /cover/ }),
        page.getByRole('heading', { level: 1 }),
        page.getByRole('region', { name: "You're In" }),
        page.getByRole('region', { name: 'About Event' }),
        page.getByRole('complementary', { name: 'Event organizers' }),
      ];
      const tops: number[] = [];
      for (const section of sections) {
        const box = await section.boundingBox();
        expect(box).not.toBeNull();
        tops.push(box!.y);
      }

      expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    });

    test('gives interactive controls 44px tap targets with 8px spacing', async ({ page }) => {
      await page.goto('/');

      const boxes = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('main a, main button, header a, header button'))
          .filter((element) => element.checkVisibility())
          .map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              label: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
            };
          }),
      );

      for (const box of boxes) {
        expect.soft(box.width, `${box.label} width`).toBeGreaterThanOrEqual(44);
        expect.soft(box.height, `${box.label} height`).toBeGreaterThanOrEqual(44);
      }

      for (const [index, a] of boxes.entries()) {
        for (const b of boxes.slice(index + 1)) {
          const gapX = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
          const gapY = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
          const isSameRow = gapY < 0;
          const isSameColumn = gapX < 0;
          if (isSameRow) {
            expect.soft(gapX, `${a.label} ↔ ${b.label}`).toBeGreaterThanOrEqual(8);
          } else if (isSameColumn) {
            expect.soft(gapY, `${a.label} ↕ ${b.label}`).toBeGreaterThanOrEqual(8);
          }
        }
      }
    });
  });
});
