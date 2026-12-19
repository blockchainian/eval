import { expect, test, type Page } from '@playwright/test';
import { fetchEvent, getRegistrationCard, resetMockApi } from './helpers';

test.beforeEach(resetMockApi);

async function openFormDialog(page: Page, trigger: string) {
  await page.getByRole('button', { name: trigger }).click();
  const dialog = page.getByRole('dialog', { name: trigger });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Community subscription toggle', () => {
  test('unsubscribes and persists across reload', async ({ page }) => {
    await page.goto('/');

    const subscribed = page.getByRole('button', { name: 'Subscribed', exact: true });
    await expect(subscribed).toHaveAttribute('aria-pressed', 'true');
    await subscribed.click();

    const subscribe = page.getByRole('button', { name: 'Subscribe', exact: true });
    await expect(subscribe).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await fetchEvent()).presentedBy.isSubscribed).toBe(false);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Subscribe', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});

test.describe('Reminder channel', () => {
  test('switches to SMS and shows the API summary', async ({ page }) => {
    await page.goto('/');

    const readinessRow = page.getByRole('button', { name: /Get Ready for the Event/ });
    await readinessRow.click();

    const dialog = page.getByRole('dialog', { name: 'Event Reminders' });
    await expect(dialog).toBeVisible();
    const sms = dialog.getByRole('radio', { name: 'SMS' });
    await sms.click();
    await expect(sms).toBeChecked();

    await expect
      .poll(async () => (await fetchEvent()).registration.readiness.reminderChannel)
      .toBe('SMS');
    const { summary } = (await fetchEvent()).registration.readiness;

    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(readinessRow).toContainText(summary);

    await page.reload();
    await expect(page.getByRole('button', { name: /Get Ready for the Event/ })).toContainText(
      summary,
    );
  });
});

test.describe('Invite a Friend', () => {
  test('validates the email, sends the invite and lists it after reload', async ({ page }) => {
    const email = 'friend@example.com';

    await page.goto('/');
    const dialog = await openFormDialog(page, 'Invite a Friend');
    const input = dialog.getByLabel('Email');
    const submit = dialog.getByRole('button', { name: 'Send Invite' });

    await submit.click();
    await expect(dialog.getByRole('alert')).toHaveText('Enter an email address.');

    await input.fill('not-an-email');
    await submit.click();
    await expect(dialog.getByRole('alert')).toHaveText('Enter a valid email address.');
    expect((await fetchEvent()).registration.invitedEmails).toEqual([]);

    await input.fill(email);
    await submit.click();
    await expect(dialog.getByRole('status')).toHaveText(`Invitation sent to ${email}.`);
    expect((await fetchEvent()).registration.invitedEmails).toContain(email);

    await page.reload();
    const reopened = await openFormDialog(page, 'Invite a Friend');
    await expect(reopened.getByRole('list', { name: 'Invited' })).toContainText(email);
  });
});

test.describe('Single-field forms', () => {
  const cases = [
    {
      trigger: 'Contact the Host',
      field: 'Message',
      submit: 'Send Message',
      required: 'Write a message for the host.',
      success: 'Your message has been sent to the host.',
    },
    {
      trigger: 'Report Event',
      field: 'Reason',
      submit: 'Submit Report',
      required: 'Tell us why you are reporting this event.',
      success: 'Thanks. Your report has been submitted.',
    },
  ];

  for (const { trigger, field, submit, required, success } of cases) {
    test(`${trigger}: rejects empty input and submits a message`, async ({ page }) => {
      await page.goto('/');
      const dialog = await openFormDialog(page, trigger);
      const submitButton = dialog.getByRole('button', { name: submit });

      await submitButton.click();
      await expect(dialog.getByRole('alert')).toHaveText(required);
      await expect(dialog.getByLabel(field)).toHaveAttribute('aria-invalid', 'true');

      await dialog.getByLabel(field).fill('Looking forward to the talk.');
      await submitButton.click();
      await expect(dialog.getByRole('status')).toHaveText(success);
      await expect(dialog.getByLabel(field)).toHaveValue('');
    });
  }
});

test.describe('Registration cancel and register again', () => {
  test('cancels, then restores the registration and Going count', async ({ page }) => {
    const initialCount = (await fetchEvent()).going.totalCount;
    const card = getRegistrationCard(page);

    await page.goto('/');
    await page.getByRole('button', { name: 'canceling your registration' }).click();

    const confirm = page.getByRole('alertdialog', { name: 'Cancel registration?' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Cancel Registration' }).click();
    await expect(confirm).toBeHidden();

    await expect(card.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${initialCount - 1} Going` })).toBeVisible();

    const cancelled = await fetchEvent();
    expect(cancelled.registration.status).toBe('cancelled');
    expect(cancelled.going.totalCount).toBe(initialCount - 1);

    await page.reload();
    await expect(card.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await page.getByRole('button', { name: 'Register Again' }).click();

    await expect(card.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${initialCount} Going` })).toBeVisible();

    const restored = await fetchEvent();
    expect(restored.registration.status).toBe('going');
    expect(restored.going.totalCount).toBe(initialCount);

    await page.reload();
    await expect(card.getByRole('heading', { name: "You're In" })).toBeVisible();
  });
});
