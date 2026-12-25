import { expect, type Locator, type Page } from '@playwright/test';

/** Opens a dialog, retrying the click because the first one can land before hydration. */
export async function openDialog(
  page: Page,
  trigger: Locator,
  dialogName: string,
): Promise<Locator> {
  const dialog = page.getByRole('dialog', { name: dialogName, exact: true });

  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await trigger.click({ timeout: 1_000 });
    }

    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });

  return dialog;
}
