import { expect, test } from '@playwright/test';

test.describe('Responsive event layout', () => {
  for (const { name, width, height } of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    test(`fits the ${name} viewport with the ticket closed and open`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const layoutShift = await page.evaluate(async () => {
        await document.fonts.ready;
        await document.querySelector<HTMLImageElement>('.event-cover')?.decode();

        return new Promise<number>((resolve) => {
          const observer = new PerformanceObserver((entries) => {
            observer.disconnect();
            const shifts = entries.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[];
            resolve(shifts.reduce((total, shift) => total + (shift.hadRecentInput ? 0 : shift.value), 0));
          });
          observer.observe({ type: 'layout-shift', buffered: true });
          requestAnimationFrame(() => requestAnimationFrame(() => {
            observer.disconnect();
            resolve(0);
          }));
        });
      });
      expect(layoutShift).toBeLessThanOrEqual(0.05);

      const hasOverflow = () => page.evaluate(() =>
        document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(await hasOverflow()).toBe(false);

      await page.getByRole('button', { name: 'Show ticket QR code' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      expect(await hasOverflow()).toBe(false);
      const box = await dialog.boundingBox();
      expect(box!.x + box!.width / 2).toBeCloseTo(width / 2, 0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
    });
  }

  test('presents task-first content and a keyboard-accessible menu on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
    const menu = page.locator('summary').filter({ hasText: 'Menu' });
    const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(mobileNav).toBeHidden();
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(mobileNav.getByRole('link', { name: 'Calendars' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(mobileNav.getByRole('link', { name: 'Events' })).toBeFocused();
    await menu.focus();
    await page.keyboard.press('Space');
    await expect(mobileNav).toBeHidden();

    const sections = [
      page.locator('.event-cover'),
      page.getByRole('heading', { level: 1 }),
      page.getByRole('region', { name: 'You’re In' }),
      page.getByRole('region', { name: 'About Event' }),
      page.getByRole('complementary', { name: 'Event community' }),
    ];
    const positions = await Promise.all(sections.map(async (section) => (await section.boundingBox())!.y));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    const controls = [
      page.getByRole('link', { name: 'Add to Calendar' }),
      page.getByRole('button', { name: 'Show ticket QR code' }),
      page.getByRole('button', { name: 'Invite a Friend' }),
    ];
    const bounds = await Promise.all(controls.map(async (control) => (await control.boundingBox())!));
    for (const box of bounds) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(bounds[1].x - (bounds[0].x + bounds[0].width)).toBeGreaterThanOrEqual(8);
  });
});
