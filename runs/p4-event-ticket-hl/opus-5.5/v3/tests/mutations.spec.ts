import { expect, test } from './fixtures';

test.describe('Event page mutations', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('community subscription', () => {
    test('toggles aria-pressed and persists after reload', async ({ page }) => {
      const toggle = page.getByRole('button', { name: 'Subscribe to RubySG Meetups' });
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(toggle).toHaveAttribute('aria-busy', 'false');

      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    });
  });

  test.describe('reminder channel', () => {
    test('switches to SMS and persists after reload', async ({ page }) => {
      const trigger = page.getByRole('button', { name: /Get Ready for the Event/ });
      await expect(trigger).toContainText('Profile Complete · Reminder: Email');

      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Get Ready for the Event' });
      await dialog.getByRole('radio', { name: 'SMS' }).check();
      await expect(dialog.getByRole('status')).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(trigger).toContainText('Profile Complete · Reminder: SMS');

      await page.reload();
      await expect(trigger).toContainText('Profile Complete · Reminder: SMS');
    });
  });

  test.describe('invite a friend', () => {
    test('rejects an invalid email, then invites a valid one that persists after reload', async ({ page }) => {
      const friendEmail = 'friend.e2e@example.com';
      const trigger = page.getByRole('button', { name: 'Invite a Friend' });
      const dialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      const emailInput = dialog.getByLabel('Email');
      const submit = dialog.getByRole('button', { name: 'Send Invite' });

      await trigger.click();
      await emailInput.fill('not-an-email');
      await submit.click();
      await expect(dialog.getByRole('alert')).toBeVisible();
      await expect(emailInput).toHaveAttribute('aria-invalid', 'true');

      await emailInput.fill(friendEmail);
      await submit.click();
      await expect(dialog.getByRole('status')).toBeVisible();

      await page.reload();
      await trigger.click();
      await expect(dialog.getByRole('list', { name: 'Invited friends' })).toContainText(friendEmail);
    });
  });

  test.describe('message forms', () => {
    const forms = [
      { trigger: 'Contact the Host', field: 'Message', submit: 'Send Message', text: 'Is there parking nearby?' },
      { trigger: 'Report Event', field: 'Reason', submit: 'Submit Report', text: 'The venue address is outdated.' },
    ];

    for (const form of forms) {
      test(`${form.trigger} rejects an empty submission and accepts a filled one`, async ({ page }) => {
        await page.getByRole('button', { name: form.trigger }).click();

        const dialog = page.getByRole('dialog', { name: form.trigger });
        const submit = dialog.getByRole('button', { name: form.submit });

        await submit.click();
        await expect(dialog.getByRole('alert')).toBeVisible();

        await dialog.getByLabel(form.field).fill(form.text);
        await submit.click();
        await expect(dialog.getByRole('status')).toBeVisible();
        await expect(dialog.getByRole('alert')).toHaveCount(0);
      });
    }
  });

  test.describe('registration', () => {
    test('cancels, persists the cancelled state across reload, and registers again', async ({ page }) => {
      const going = page.getByRole('heading', { name: /\d+ Going/ });
      await expect(going).toHaveText('37 Going');

      await page.getByRole('button', { name: 'canceling your registration' }).click();
      const confirm = page.getByRole('dialog', { name: 'Cancel Registration?' });
      await confirm.getByRole('button', { name: 'Cancel Registration' }).click();
      await expect(confirm).toBeHidden();

      const assertCancelled = async () => {
        await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
        await expect(going).toHaveText('36 Going');
        await expect(page.getByRole('button', { name: 'Register Again' })).toBeVisible();
      };

      await assertCancelled();
      await page.reload();
      await assertCancelled();

      await page.getByRole('button', { name: 'Register Again' }).click();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(going).toHaveText('37 Going');
    });
  });
});
