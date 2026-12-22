import type { Page } from '@playwright/test';
import { expect, test } from './support/mock-api';

const MOBILE_VIEWPORT = { width: 390, height: 844 };

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1194 },
  { name: 'mobile', ...MOBILE_VIEWPORT },
];

async function measureHorizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe('Responsive layout', () => {
  for (const { name, width, height } of VIEWPORTS) {
    test(`has no horizontal overflow on ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');

      expect(await measureHorizontalOverflow(page)).toBe(0);

      await page.getByRole('button', { name: /QR/ }).click();
      await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 });
      expect(await measureHorizontalOverflow(page)).toBe(0);
    });
  }

  test('shows the full navigation on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const mainNavigation = page.getByRole('navigation', { name: 'Main' });
    await expect(mainNavigation.getByRole('link')).toHaveText(['Events', 'Calendars', 'Discover']);
    await expect(page.getByRole('button', { name: /navigation menu/ })).toBeHidden();
  });

  test.describe('Mobile', () => {
    test.use({ viewport: MOBILE_VIEWPORT });

    test('collapses the navigation into an accessible menu', async ({ page }) => {
      await page.goto('/');
      const mainNavigation = page.getByRole('navigation', { name: 'Main' });
      const menuButton = page.getByRole('button', { name: /navigation menu/ });
      await expect(mainNavigation).toBeHidden();
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

      await menuButton.click();

      await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
      await expect(mainNavigation.getByRole('link')).toHaveText([
        'Events',
        'Calendars',
        'Discover',
        'Create Event',
      ]);

      await page.keyboard.press('Escape');

      await expect(mainNavigation).toBeHidden();
      await expect(menuButton).toBeFocused();
    });

    test('orders content by task', async ({ page, mockApi }) => {
      const event = await mockApi.readEvent();
      await page.goto('/');

      const sectionsInOrder = [
        page.getByRole('img', { name: `${event.title} cover` }),
        page.getByRole('heading', { level: 1 }),
        page.getByRole('region', { name: 'You’re In' }),
        page.getByRole('region', { name: event.about.heading }),
        page.getByRole('region', { name: 'Presented by' }),
        page.getByRole('region', { name: 'Hosted By' }),
        page.getByRole('region', { name: /Going$/ }),
        page.getByRole('button', { name: 'Contact the Host' }),
      ];
      const sectionTops: number[] = [];
      for (const section of sectionsInOrder) {
        const sectionBox = await section.boundingBox();
        sectionTops.push(sectionBox!.y);
      }

      expect(sectionTops).toEqual(sectionTops.toSorted((first, second) => first - second));
    });

    test('gives controls 44px targets that are at least 8px apart', async ({ page }) => {
      await page.goto('/');

      const targetProblems = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('main a, main button, header a, header button')]
          .map((element) => ({
            label: element.getAttribute('aria-label') ?? element.textContent,
            isInline: getComputedStyle(element).display === 'inline',
            box: element.getBoundingClientRect(),
          }))
          .filter(({ box }) => box.width > 0);

        const undersized = controls
          .filter(({ box }) => box.width < 44 || box.height < 44)
          .map(({ label, box }) => `${label}: ${box.width}x${box.height}`);

        // Links inside prose are spaced by the text around them.
        const blockControls = controls.filter(({ isInline }) => !isInline);
        const crowded = blockControls.flatMap((control, controlIndex) =>
          blockControls.slice(controlIndex + 1).flatMap((neighbor) => {
            const horizontalGap = Math.max(
              neighbor.box.left - control.box.right,
              control.box.left - neighbor.box.right,
            );
            const verticalGap = Math.max(
              neighbor.box.top - control.box.bottom,
              control.box.top - neighbor.box.bottom,
            );
            const gap = Math.max(horizontalGap, verticalGap);
            return gap < 7.99 ? [`${control.label} / ${neighbor.label}: ${gap}`] : [];
          }),
        );

        return { undersized, crowded };
      });

      expect(targetProblems).toEqual({ undersized: [], crowded: [] });
    });
  });
});

test.describe('Motion and stability', () => {
  test('disables dialog transitions when reduced motion is requested', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await page.getByRole('button', { name: /QR/ }).click();

    await expect(page.getByRole('dialog')).toHaveCSS('transition-property', 'none');
  });

  test('keeps cumulative layout shift within budget', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);

    const layoutShift = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let totalShift = 0;
          new PerformanceObserver((entryList) => {
            for (const entry of entryList.getEntries()) {
              totalShift += (entry as PerformanceEntry & { value: number }).value;
            }
          }).observe({ type: 'layout-shift', buffered: true });
          requestAnimationFrame(() => setTimeout(() => resolve(totalShift), 100));
        }),
    );

    expect(layoutShift).toBeLessThanOrEqual(0.05);
  });
});
