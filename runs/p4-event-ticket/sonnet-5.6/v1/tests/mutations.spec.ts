import { expect, test } from '@playwright/test';
import { resetMockApi } from './reset-mock-api';

test.beforeEach(async ({ request }) => {
  await resetMockApi(request);
});

test.afterAll(async ({ playwright }) => {
  const request = await playwright.request.newContext();
  await resetMockApi(request);
  await request.dispose();
});

test.describe('Mutations', () => {
  test('persists the subscription toggle', async ({ page }) => {
    await page.goto('/');
    const subscribeToggle = page.getByRole('button', { name: /Subscribe/ });
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'true');

    await subscribeToggle.click();
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');

    await expect(subscribeToggle).toBeEnabled();
    await page.reload();
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('persists the reminder channel', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Reminder: Email/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'SMS' }).click();
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(page.getByRole('button', { name: /Reminder: SMS/ })).toBeVisible();
  });

  test('validates and sends an invite', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel("Friend's email").fill('not-an-email');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();

    await dialog.getByLabel("Friend's email").fill('friend@example.com');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(dialog.getByText('Invite sent to friend@example.com.')).toBeVisible();
  });

  const feedbackForms = [
    { trigger: 'Contact the Host', field: 'Message', submit: 'Send Message', success: 'Message sent to the host.' },
    { trigger: 'Report Event', field: 'Reason', submit: 'Submit Report', success: 'Report submitted.' },
  ];

  for (const form of feedbackForms) {
    test(`validates and submits ${form.trigger}`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: form.trigger }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: form.submit }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();

      await dialog.getByLabel(form.field).fill('Hello from the end-to-end test');
      await dialog.getByRole('button', { name: form.submit }).click();
      await expect(dialog.getByText(form.success)).toBeVisible();
    });
  }

  test('cancels and restores the registration', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'canceling your registration' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel Registration' }).click();

    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '36 Going' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();

    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('heading', { name: '37 Going' })).toBeVisible();
  });
});
