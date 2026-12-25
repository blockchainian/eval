import { expect, test } from '@playwright/test';
import { openHome } from './support';

const dialogForms = [
  {
    trigger: 'Contact the Host',
    fieldLabel: 'Message',
    submitLabel: 'Send Message',
    emptyError: 'Message cannot be empty.',
    successMessage: 'Your message was sent to the host.',
  },
  {
    trigger: 'Report Event',
    fieldLabel: 'Reason',
    submitLabel: 'Submit Report',
    emptyError: 'Reason cannot be empty.',
    successMessage: 'Your report was submitted.',
  },
];

test.describe('Community sidebar', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('renders the community, hosts and attendee count', async ({ page }) => {
    const sidebar = page.getByRole('complementary', { name: 'Community and hosts' });

    await expect(sidebar.getByRole('link', { name: 'RubySG Meetups', exact: true })).toBeVisible();
    await expect(sidebar.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Onur Ozer on X' })).toBeVisible();
    await expect(sidebar.getByRole('heading', { name: '37 Going' })).toBeVisible();
    await expect(sidebar.getByText('Elisha Tan, Ryan Teo and 35 others')).toBeVisible();
  });

  test('persists the subscription toggle across reload', async ({ page }) => {
    const subscribeToggle = page.getByRole('button', { name: 'Subscribe to RubySG Meetups' });
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'true');

    await subscribeToggle.click();
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(subscribeToggle).toBeEnabled();
    await page.reload();

    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');
  });

  for (const dialogForm of dialogForms) {
    test(`${dialogForm.trigger} rejects empty input and then succeeds`, async ({ page }) => {
      await page.getByRole('button', { name: dialogForm.trigger }).click();
      const dialog = page.getByRole('dialog', { name: dialogForm.trigger });
      const submitButton = dialog.getByRole('button', { name: dialogForm.submitLabel });

      await submitButton.click();
      await expect(dialog.getByRole('status')).toHaveText(dialogForm.emptyError);

      await dialog.getByLabel(dialogForm.fieldLabel).fill('Looking forward to the meetup.');
      await submitButton.click();
      await expect(dialog.getByRole('status')).toHaveText(dialogForm.successMessage);
    });
  }
});
