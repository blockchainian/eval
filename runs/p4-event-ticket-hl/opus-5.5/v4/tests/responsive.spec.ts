import { expect } from '@playwright/test';
import { test } from './support/mock-api';

const MIN_TARGET_SIZE = 44;
const MIN_TARGET_GAP = 8;

const viewports = [
  { name: 'desktop', width: 1440, height: 900, mobile: false },
  { name: 'tablet', width: 834, height: 1194, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
];

test.describe('Responsive layout', () => {
  for (const viewport of viewports) {
    test(`${viewport.name} ${viewport.width}x${viewport.height} has no horizontal overflow and the right navigation`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

      const header = page.getByRole('banner');
      const desktopOnly = [
        header.getByRole('navigation', { name: 'Primary' }),
        header.getByText('12:55 PM GMT+7'),
        header.getByRole('link', { name: 'Create Event' }),
      ];
      for (const locator of desktopOnly) {
        await (viewport.mobile ? expect(locator).toBeHidden() : expect(locator).toBeVisible());
      }

      const menuButton = header.getByRole('button', { name: 'Open menu' });
      await (viewport.mobile ? expect(menuButton).toBeVisible() : expect(menuButton).toBeHidden());
    });
  }
});

test.describe('Mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('collapses secondary navigation into an accessible menu', async ({ page }) => {
    const menuButton = page.getByRole('banner').getByRole('button', { name: 'Open menu' });
    await expect(menuButton).toHaveAttribute('aria-haspopup', 'dialog');

    await menuButton.click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();

    const mobileNav = menu.getByRole('navigation', { name: 'Mobile' });
    for (const name of ['Events', 'Calendars', 'Discover', 'Create Event']) {
      await expect(mobileNav.getByRole('link', { name, exact: true })).toBeVisible();
    }

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('stacks sections in the mobile order', async ({ page }) => {
    const order = ['cover', 'header', 'registration', 'about', 'community'];
    const tops: number[] = [];

    for (const name of order) {
      const box = await page.locator(`[data-section="${name}"]`).boundingBox();
      expect(box, `section ${name} is rendered`).not.toBeNull();
      tops.push(box!.y);
    }

    for (let index = 1; index < tops.length; index++) {
      expect(tops[index], `${order[index]} is below ${order[index - 1]}`).toBeGreaterThan(tops[index - 1]);
    }
  });

  test('keeps tap targets at least 44x44 and 8px apart', async ({ page }) => {
    const violations = await page.evaluate(
      ({ minSize, minGap }) => {
        const selector = ['button', 'a', 'input', 'textarea']
          .flatMap((tag) => [`header ${tag}`, `main ${tag}`])
          .join(', ');

        const targets = Array.from(document.querySelectorAll<HTMLElement>(selector))
          .filter((element) => !element.closest('[data-prose]'))
          .filter((element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
          .map((element) => ({ element, rect: element.getBoundingClientRect() }))
          .filter(({ rect }) => rect.width > 1 && rect.height > 1);

        const describe = (element: HTMLElement) =>
          `${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40)}"`;

        const problems: string[] = [];

        for (const { element, rect } of targets) {
          if (rect.width + 0.5 < minSize || rect.height + 0.5 < minSize) {
            problems.push(`${describe(element)} is ${Math.round(rect.width)}x${Math.round(rect.height)}`);
          }
        }

        for (let i = 0; i < targets.length; i++) {
          for (let j = i + 1; j < targets.length; j++) {
            const a = targets[i];
            const b = targets[j];
            if (a.element.contains(b.element) || b.element.contains(a.element)) {
              continue;
            }

            const gapX = Math.max(b.rect.left - a.rect.right, a.rect.left - b.rect.right);
            const gapY = Math.max(b.rect.top - a.rect.bottom, a.rect.top - b.rect.bottom);
            const gap = Math.max(gapX, gapY);
            if (gap + 0.5 < minGap) {
              problems.push(`${describe(a.element)} and ${describe(b.element)} are ${Math.round(gap)}px apart`);
            }
          }
        }

        return problems;
      },
      { minSize: MIN_TARGET_SIZE, minGap: MIN_TARGET_GAP },
    );

    expect(violations).toEqual([]);
  });
});
