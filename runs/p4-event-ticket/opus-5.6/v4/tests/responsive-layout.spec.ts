import { expect, openEventPage, readEvent, test } from './support/mock-api';

const desktopViewport = { width: 1440, height: 900 };
const tabletViewport = { width: 834, height: 1194 };
const mobileViewport = { width: 390, height: 844 };

test.describe('Responsive layout', () => {
  const viewports = [
    { name: 'desktop', size: desktopViewport },
    { name: 'tablet', size: tabletViewport },
    { name: 'mobile', size: mobileViewport },
  ];

  for (const viewport of viewports) {
    test(`has no horizontal overflow on ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport.size);
      await openEventPage(page);

      const overflowWidth = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflowWidth).toBeLessThanOrEqual(0);
    });
  }

  test.describe('Desktop', () => {
    test.use({ viewport: desktopViewport });

    test('shows the whole registration card above the fold', async ({ page }) => {
      await openEventPage(page);

      const registrationCard = page.getByRole('region', { name: 'Registration' });

      await expect(registrationCard).toBeInViewport({ ratio: 1 });
    });
  });

  test.describe('Mobile', () => {
    test.use({ viewport: mobileViewport });

    test('collapses secondary navigation into an accessible menu', async ({ page }) => {
      await openEventPage(page);
      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      await page.getByRole('button', { name: 'Open menu' }).click();

      const mobileNavigation = page.getByRole('navigation', { name: 'Mobile' });
      for (const linkName of ['Events', 'Calendars', 'Discover']) {
        await expect(mobileNavigation.getByRole('link', { name: linkName })).toBeVisible();
      }

      await page.keyboard.press('Escape');
      await expect(mobileNavigation).toBeHidden();
    });

    test('stacks the sections in task-first order', async ({ page, request }) => {
      const event = await readEvent(request);
      await openEventPage(page);
      const main = page.getByRole('main');

      const sectionsInOrder = [
        main.getByRole('img', { name: event.title }).first(),
        main.getByRole('heading', { level: 1 }),
        main.getByRole('region', { name: 'Registration' }),
        main.getByRole('heading', { name: event.about.heading }),
        main.getByRole('region', { name: 'Presented by' }),
        main.getByRole('heading', { name: 'Hosted By' }),
        main.getByRole('heading', { name: `${event.going.totalCount} Going` }),
        main.getByRole('button', { name: 'Contact the Host' }),
      ];
      const sectionTops: number[] = [];
      for (const section of sectionsInOrder) {
        const box = await section.boundingBox();
        expect(box).not.toBeNull();
        sectionTops.push(box!.y);
      }

      const sortedTops = [...sectionTops].sort((first, second) => first - second);
      expect(sectionTops).toEqual(sortedTops);
    });

    test('gives every visible button a 44px tap target', async ({ page }) => {
      await openEventPage(page);

      const visibleButtons = page.locator('header, main').getByRole('button');
      await expect(visibleButtons.first()).toBeVisible();

      const undersizedButtons = await visibleButtons.evaluateAll((buttons) =>
        buttons
          .map((button) => {
            const { width, height } = button.getBoundingClientRect();
            const label = button.getAttribute('aria-label') ?? button.textContent;
            return { label, width, height };
          })
          .filter(({ width, height }) => width < 44 || height < 44),
      );

      expect(undersizedButtons).toEqual([]);
    });
  });
});
