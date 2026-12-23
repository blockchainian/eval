import { expect, openEventPage, test } from './support/fixtures';

const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const TABLET_VIEWPORT = { width: 834, height: 1194 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };

test.describe('Responsive layout', () => {
  for (const viewport of [DESKTOP_VIEWPORT, TABLET_VIEWPORT, MOBILE_VIEWPORT]) {
    test(`has no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openEventPage(page);

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }

  test.describe('Desktop', () => {
    test.use({ viewport: DESKTOP_VIEWPORT });

    test('shows the whole registration card above the fold', async ({ page }) => {
      await openEventPage(page);

      await expect(page.getByRole('region', { name: 'Registration' })).toBeInViewport({ ratio: 1 });
    });
  });

  test.describe('Mobile', () => {
    test.use({ viewport: MOBILE_VIEWPORT });

    test.beforeEach(async ({ page }) => {
      await openEventPage(page);
    });

    test('orders the content task first', async ({ page, initialEvent }) => {
      const { title, featuredIn, schedule, venue, presentedBy, going, about } = initialEvent;
      const contentInExpectedOrder = [
        { name: 'cover', locator: page.getByRole('img', { name: `${title} cover` }) },
        {
          name: 'featured badge',
          locator: page.getByRole('link', { name: `${featuredIn.label} ${featuredIn.region}` }),
        },
        { name: 'title', locator: page.getByRole('heading', { level: 1 }) },
        { name: 'date', locator: page.getByText(schedule.displayDate, { exact: true }) },
        { name: 'venue', locator: page.getByRole('link', { name: venue.name }) },
        { name: 'registration', locator: page.getByRole('region', { name: 'Registration' }) },
        { name: 'about', locator: page.getByRole('region', { name: about.heading }) },
        {
          name: 'presented by',
          locator: page.getByRole('button', { name: `Subscribed to ${presentedBy.name}` }),
        },
        { name: 'hosted by', locator: page.getByRole('region', { name: 'Hosted By' }) },
        {
          name: 'going',
          locator: page.getByRole('region', { name: `${going.totalCount} Going` }),
        },
        { name: 'contact', locator: page.getByRole('button', { name: 'Contact the Host' }) },
      ];

      const measuredContent = await Promise.all(
        contentInExpectedOrder.map(async ({ name, locator }) => {
          const top = await locator.evaluate((element) => element.getBoundingClientRect().top);
          return { name, top };
        }),
      );
      const namesFromTopToBottom = measuredContent
        .toSorted((first, second) => first.top - second.top)
        .map(({ name }) => name);

      expect(namesFromTopToBottom).toEqual(contentInExpectedOrder.map(({ name }) => name));
    });

    test('collapses secondary navigation into a menu that Escape closes', async ({ page }) => {
      const menuButton = page.getByRole('button', { name: 'Open menu' });
      const mobileNavigation = page.getByRole('navigation', { name: 'Mobile' });

      await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

      await menuButton.click();

      await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
      await expect(mobileNavigation.getByRole('link')).toHaveText([
        'Events',
        'Calendars',
        'Discover',
        'Create Event',
      ]);

      await page.keyboard.press('Escape');

      await expect(mobileNavigation).toBeHidden();
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    });

    test('gives controls a tap target of at least 44x44', async ({ page, initialEvent }) => {
      const aboutSection = page.getByRole('region', { name: initialEvent.about.heading });

      // Links inside the About prose are inline text. document.querySelectorAll does not enter
      // the shadow root of the Next.js dev overlay, so its controls are never collected.
      const { measuredCount, undersizedControls } = await aboutSection.evaluate((aboutElement) => {
        const minimumSize = 44;
        const measuredControls = Array.from(
          document.querySelectorAll<HTMLElement>('button, a[href]'),
        )
          .filter((control) => control.checkVisibility() && !aboutElement.contains(control))
          .map((control) => {
            const { width, height } = control.getBoundingClientRect();
            return {
              name: control.getAttribute('aria-label') ?? control.textContent,
              width: Math.round(width),
              height: Math.round(height),
            };
          });

        return {
          measuredCount: measuredControls.length,
          undersizedControls: measuredControls.filter(
            ({ width, height }) => width < minimumSize || height < minimumSize,
          ),
        };
      });

      expect(measuredCount).toBeGreaterThan(0);
      expect(undersizedControls).toEqual([]);
    });
  });
});
