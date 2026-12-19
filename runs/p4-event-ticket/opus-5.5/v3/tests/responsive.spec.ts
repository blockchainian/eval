import { expect, test, type Locator } from '@playwright/test';
import { fetchEvent, getRegistrationCard, resetMockApi } from './helpers';

test.beforeEach(resetMockApi);

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1194 },
  { name: 'mobile', width: 390, height: 844 },
];

const MOBILE = { width: 390, height: 844 };
const MIN_TARGET = 44;

async function getTop(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error(`No bounding box for ${locator}`);
  }

  return box.y;
}

test.describe('No horizontal overflow', () => {
  for (const { name, width, height } of VIEWPORTS) {
    test(`${name} ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});

test.describe('Desktop layout', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('shows the registration card above the fold', async ({ page }) => {
    await page.goto('/');

    const box = await getRegistrationCard(page).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);
  });
});

test.describe('Mobile layout', () => {
  test.use({ viewport: MOBILE });

  test('collapses primary navigation into an accessible menu', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
    await page.getByRole('button', { name: 'Open navigation menu' }).click();

    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    for (const item of ['Events', 'Calendars', 'Discover']) {
      await expect(menu.getByRole('menuitem', { name: item })).toBeVisible();
    }
  });

  test('stacks main content in task-first order', async ({ page }) => {
    const event = await fetchEvent();

    await page.goto('/');

    const sequence = [
      page.getByRole('img', { name: `${event.title} cover` }),
      page.getByRole('heading', { level: 1 }),
      getRegistrationCard(page),
      page.getByRole('heading', { name: event.about.heading }),
      page.getByText('Presented by', { exact: true }),
      page.getByRole('heading', { name: 'Hosted By' }),
      page.getByRole('heading', { name: `${event.going.totalCount} Going` }),
      page.getByRole('button', { name: 'Contact the Host' }),
    ];

    const tops: number[] = [];
    for (const locator of sequence) {
      tops.push(await getTop(locator));
    }
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  });

  test('gives registration card controls at least 44x44 touch targets', async ({ page }) => {
    await page.goto('/');

    const controls = getRegistrationCard(page).locator('a, button');
    await expect(controls.first()).toBeVisible();

    const undersized: string[] = [];
    for (const control of await controls.all()) {
      const box = await control.boundingBox();
      if (box && (box.width < MIN_TARGET || box.height < MIN_TARGET)) {
        const label = (await control.getAttribute('aria-label')) ?? (await control.innerText());
        undersized.push(`${label.trim()} (${box.width}x${box.height})`);
      }
    }
    expect(undersized).toEqual([]);
  });
});
