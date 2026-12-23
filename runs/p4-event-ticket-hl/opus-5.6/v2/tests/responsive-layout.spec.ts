import type { Page } from '@playwright/test';
import { expect, getRegistrationCard, getVisibleText, openEventPage, test } from './support/event-page';

const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const TABLET_VIEWPORT = { width: 834, height: 1194 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };

const MINIMUM_TAP_TARGET_SIZE = 44;
const MAXIMUM_LAYOUT_SHIFT = 0.05;

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => {
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });

  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function expectPrimaryNavigation(page: Page): Promise<void> {
  const primaryNavigation = page.getByRole('navigation', { name: 'Primary', exact: true });

  for (const linkName of ['Events', 'Calendars', 'Discover']) {
    await expect(primaryNavigation.getByRole('link', { name: linkName, exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeHidden();
}

async function measureCumulativeLayoutShift(page: Page): Promise<number> {
  return page.evaluate(async () => {
    interface LayoutShiftEntry extends PerformanceEntry {
      value: number;
      hadRecentInput: boolean;
    }

    let cumulativeLayoutShift = 0;
    const addLayoutShifts = (entries: PerformanceEntryList) => {
      for (const entry of entries as LayoutShiftEntry[]) {
        if (!entry.hadRecentInput) {
          cumulativeLayoutShift += entry.value;
        }
      }
    };
    const waitForNextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

    const layoutShiftObserver = new PerformanceObserver((entryList) => addLayoutShifts(entryList.getEntries()));
    layoutShiftObserver.observe({ type: 'layout-shift', buffered: true });

    // Buffered entries arrive asynchronously, after fonts have settled and frames have been painted.
    await document.fonts.ready;
    await waitForNextFrame();
    await waitForNextFrame();

    addLayoutShifts(layoutShiftObserver.takeRecords());
    layoutShiftObserver.disconnect();

    return cumulativeLayoutShift;
  });
}

test.describe('Desktop layout', () => {
  test.use({ viewport: DESKTOP_VIEWPORT });

  test('has no horizontal overflow', async ({ page }) => {
    await openEventPage(page);

    await expectNoHorizontalOverflow(page);
  });

  test('shows the primary navigation', async ({ page }) => {
    await openEventPage(page);

    await expectPrimaryNavigation(page);
  });

  test('stays visually stable while loading', async ({ page }) => {
    await openEventPage(page);

    const cumulativeLayoutShift = await measureCumulativeLayoutShift(page);

    expect(cumulativeLayoutShift).toBeLessThanOrEqual(MAXIMUM_LAYOUT_SHIFT);
  });
});

test.describe('Tablet layout', () => {
  test.use({ viewport: TABLET_VIEWPORT });

  test('has no horizontal overflow', async ({ page }) => {
    await openEventPage(page);

    await expectNoHorizontalOverflow(page);
  });

  test('shows the primary navigation', async ({ page }) => {
    await openEventPage(page);

    await expectPrimaryNavigation(page);
  });
});

test.describe('Mobile layout', () => {
  // Reduced motion lets the dialog be measured at its final size.
  test.use({ viewport: MOBILE_VIEWPORT, contextOptions: { reducedMotion: 'reduce' } });

  test('has no horizontal overflow', async ({ page }) => {
    await openEventPage(page);

    await expectNoHorizontalOverflow(page);
  });

  test('stacks sections in task-first order', async ({ page, mockEventApi }) => {
    const event = await mockEventApi.fetchEvent();
    await openEventPage(page);
    const sectionsInOrder = [
      { name: 'cover', locator: page.getByRole('img', { name: `${event.title} cover`, exact: true }) },
      { name: 'title', locator: page.getByRole('heading', { level: 1, name: event.title, exact: true }) },
      { name: 'registration', locator: getRegistrationCard(page) },
      { name: 'about', locator: page.getByRole('heading', { level: 2, name: event.about.heading, exact: true }) },
      { name: 'community', locator: getVisibleText(page, event.presentedBy.name) },
    ];

    let previousSectionTop = Number.NEGATIVE_INFINITY;
    for (const section of sectionsInOrder) {
      const sectionTop = await section.locator.evaluate((element) => {
        return element.getBoundingClientRect().top + window.scrollY;
      });

      expect(sectionTop, `${section.name} is below the previous section`).toBeGreaterThan(previousSectionTop);
      previousSectionTop = sectionTop;
    }
  });

  test('gives every visible link and button a large enough tap target', async ({ page }) => {
    await openEventPage(page);

    const undersizedControls = await page.evaluate((minimumSize) => {
      return Array.from(document.querySelectorAll('a, button'))
        .filter((control) => control.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .map((control) => {
          const { width, height } = control.getBoundingClientRect();
          return {
            label: control.getAttribute('aria-label') ?? control.textContent?.trim(),
            width: Math.round(width),
            height: Math.round(height),
          };
        })
        .filter(({ width, height }) => width < minimumSize || height < minimumSize);
    }, MINIMUM_TAP_TARGET_SIZE);

    expect(undersizedControls).toEqual([]);
  });

  test('fits the ticket dialog inside the viewport', async ({ page, mockEventApi }) => {
    const ticket = await mockEventApi.fetchTicket();
    await openEventPage(page);

    await page.getByRole('button', { name: 'Show ticket QR code', exact: true }).click();
    const ticketDialog = page.getByRole('dialog', { name: ticket.eventTitle, exact: true });
    await expect(ticketDialog).toBeVisible();

    await expect(ticketDialog).toBeInViewport({ ratio: 1 });
  });
});

test.describe('Mobile navigation menu', () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test('replaces the primary navigation with a menu button', async ({ page }) => {
    await openEventPage(page);

    await expect(page.getByRole('navigation', { name: 'Primary', exact: true })).toBeHidden();
    const menuButton = page.getByRole('button', { name: 'Open menu', exact: true });
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  test('opens the navigation links', async ({ page }) => {
    await openEventPage(page);
    // An open modal menu can hide its own trigger from the accessibility tree.
    const menuButton = page.getByRole('button', { name: 'Open menu', exact: true, includeHidden: true });

    await menuButton.click();

    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const mobileNavigation = page.getByRole('navigation', { name: 'Mobile', exact: true });
    for (const linkName of ['Events', 'Calendars', 'Discover', 'Create Event']) {
      await expect(mobileNavigation.getByRole('link', { name: linkName, exact: true })).toBeVisible();
    }
  });

  test('closes with Escape', async ({ page }) => {
    await openEventPage(page);
    const menuButton = page.getByRole('button', { name: 'Open menu', exact: true });
    const mobileNavigation = page.getByRole('navigation', { name: 'Mobile', exact: true });
    await menuButton.click();
    await expect(mobileNavigation).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(mobileNavigation).toBeHidden();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });
});
