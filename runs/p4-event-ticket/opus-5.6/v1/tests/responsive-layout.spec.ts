import type { Page } from '@playwright/test';
import { expect, test } from './support/event-test';

const desktopViewport = { width: 1440, height: 900 };
const tabletViewport = { width: 834, height: 1194 };
const mobileViewport = { width: 390, height: 844 };

async function measureHorizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe('Responsive layout', () => {
  for (const viewport of [desktopViewport, tabletViewport, mobileViewport]) {
    test(`has no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');

      expect(await measureHorizontalOverflow(page)).toBeLessThanOrEqual(0);

      await page.getByRole('button', { name: 'Ticket QR Code' }).click();
      const dialogBox = await page.getByRole('dialog').boundingBox();
      expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
      expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(viewport.width);
    });
  }

  test.describe('Desktop', () => {
    test.use({ viewport: desktopViewport });

    test('shows the whole registration card above the fold', async ({ page }) => {
      await page.goto('/');

      await expect(page.getByRole('region', { name: "You're In" })).toBeInViewport({ ratio: 1 });
    });
  });

  test.describe('Mobile', () => {
    test.use({ viewport: mobileViewport });

    test('collapses navigation into a menu that closes with Escape', async ({ page }) => {
      await page.goto('/');
      const calendarsLink = page.getByRole('link', { name: 'Calendars' });
      const menuButton = page.getByRole('button', { name: 'Menu' });
      await expect(calendarsLink).toBeHidden();
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

      await menuButton.click();

      await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
      await expect(calendarsLink).toBeVisible();
      await expect(page.getByRole('link', { name: 'Discover' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Create Event' })).toBeVisible();

      await page.keyboard.press('Escape');

      await expect(calendarsLink).toBeHidden();
      await expect(menuButton).toBeFocused();
    });

    test('orders content task first', async ({ page, mockApi }) => {
      const event = await mockApi.fetchEvent();
      await page.goto('/');

      const contentInExpectedOrder = [
        page.getByRole('img', { name: `${event.title} cover` }),
        page.getByRole('heading', { level: 1 }),
        page.getByRole('heading', { name: "You're In" }),
        page.getByRole('heading', { name: event.about.heading }),
        page.getByRole('heading', { name: event.presentedBy.name }),
        page.getByRole('heading', { name: 'Hosted By' }),
        page.getByRole('heading', { name: `${event.going.totalCount} Going` }),
        page.getByRole('button', { name: 'Contact the Host' }),
        page.getByRole('button', { name: 'Report Event' }),
      ];
      const topOffsets: number[] = [];
      for (const content of contentInExpectedOrder) {
        const contentBox = await content.boundingBox();
        topOffsets.push(contentBox!.y);
      }

      const sortedTopOffsets = [...topOffsets].sort((first, second) => first - second);
      expect(topOffsets).toEqual(sortedTopOffsets);
    });

    test('gives every control a 44px tap target', async ({ page }) => {
      await page.goto('/');

      const undersizedControls = await page
        .locator('header, main')
        .locator('a, button')
        .evaluateAll((controls) =>
          controls
            .map((control) => ({
              name: control.getAttribute('aria-label') ?? control.textContent,
              box: control.getBoundingClientRect(),
            }))
            .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
            .map(({ name, box }) => `${name}: ${box.width}x${box.height}`),
        );

      expect(undersizedControls).toEqual([]);
    });
  });
});
