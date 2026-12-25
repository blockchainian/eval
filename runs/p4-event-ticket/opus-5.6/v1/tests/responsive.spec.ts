import { expect, test, type Locator } from '@playwright/test';
import { fetchEvent, resetMockApi } from './support/mock-api';
import { openDialog } from './support/open-dialog';

const desktopViewport = { width: 1440, height: 900 };
const tabletViewport = { width: 834, height: 1194 };
const mobileViewport = { width: 390, height: 844 };

const minimumTapTargetSize = 44;

async function measureBoundingBox(locator: Locator) {
  await expect(locator).toBeVisible();
  const boundingBox = await locator.boundingBox();

  if (!boundingBox) {
    throw new Error(`No bounding box for ${locator}`);
  }

  return boundingBox;
}

test.beforeEach(async () => {
  await resetMockApi();
});

test.describe('Viewport overflow', () => {
  for (const viewport of [desktopViewport, tabletViewport, mobileViewport]) {
    test(`has no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const overflowWidth = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflowWidth).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('Mobile layout', () => {
  test.use({ viewport: mobileViewport });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('collapses the primary navigation into a menu', async ({ page }) => {
    const primaryNavigation = page.getByRole('navigation', { name: 'Primary' });
    const openMenuButton = page.getByRole('button', { name: 'Open menu' });

    // Navigation swaps with the menu button between desktop and mobile
    await page.setViewportSize(desktopViewport);
    await expect(primaryNavigation).toBeVisible();
    await expect(openMenuButton).toBeHidden();

    await page.setViewportSize(mobileViewport);
    await expect(primaryNavigation).toBeHidden();

    // Menu contents
    const menuDialog = await openDialog(page, openMenuButton, 'Menu');
    for (const linkName of ['Events', 'Calendars', 'Discover']) {
      await expect(menuDialog.getByRole('link', { name: linkName })).toBeVisible();
    }
  });

  test('gives the main controls a 44px tap target', async ({ page }) => {
    const { presentedBy } = await fetchEvent();
    const mainControls = [
      page.getByRole('button', { name: 'Open menu' }),
      page.getByRole('link', { name: 'Add to Calendar' }),
      page.getByRole('button', { name: 'Show ticket QR code' }),
      page.getByRole('button', { name: 'Invite a Friend' }),
      page.getByRole('button', { name: 'Get Ready for the Event' }),
      page.getByRole('button', { name: `Subscribe to ${presentedBy.name}` }),
      page.getByRole('button', { name: 'Contact the Host' }),
      page.getByRole('button', { name: 'Report Event' }),
    ];

    for (const control of mainControls) {
      const { width, height } = await measureBoundingBox(control);

      expect.soft(width, `width of ${control}`).toBeGreaterThanOrEqual(minimumTapTargetSize);
      expect.soft(height, `height of ${control}`).toBeGreaterThanOrEqual(minimumTapTargetSize);
    }
  });

  test('stacks the sections in task-first order', async ({ page }) => {
    const event = await fetchEvent();
    const coverFileName = event.coverImageUrl.split('/').at(-1);
    const sectionsInOrder = [
      page.locator(`img[src*="${coverFileName}"]`).filter({ visible: true }).first(),
      page.getByRole('heading', { level: 1, name: event.title }),
      page.getByRole('heading', { name: 'You’re In' }),
      page.getByRole('heading', { name: event.about.heading }),
      page.getByRole('button', { name: `Subscribe to ${event.presentedBy.name}` }),
    ];

    const sectionTops: number[] = [];
    for (const section of sectionsInOrder) {
      const { y } = await measureBoundingBox(section);
      sectionTops.push(y);
    }

    const sortedSectionTops = [...sectionTops].sort((first, second) => first - second);
    expect(sectionTops).toEqual(sortedSectionTops);
  });
});
