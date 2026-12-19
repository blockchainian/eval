import { expect, test } from '@playwright/test';
import { eventApiUrl, initial, readEvent, readTicket, resetStore } from './event-api';

test.beforeEach(async ({ request, page }) => {
  await resetStore(request);
  await page.goto('/');
});

test.afterEach(async ({ request }) => {
  await resetStore(request);
});

test.describe('Subscription and reminders', () => {
  test('toggles the community subscription and preserves it on reload', async ({ page, request }) => {
    const subscription = page.getByRole('button', { name: /^(subscribe|subscribed)$/i });
    await expect(subscription).toHaveAttribute('aria-pressed', 'true');

    await subscription.click();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(false);
    await page.reload();
    await expect(subscription).toHaveAttribute('aria-pressed', 'false');

    await subscription.click();
    await expect(subscription).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(true);
  });

  test('saves each reminder channel and reloads the selection from the API', async ({ page, request }) => {
    const { readiness } = initial.event.registration;
    const trigger = page.getByRole('button', { name: new RegExp(readiness.title) });
    const dialog = page.getByRole('dialog', { name: readiness.title });
    let previousChannel = readiness.reminderChannel;

    for (const channel of ['SMS', 'None', 'Email'] as const) {
      await trigger.click();
      await expect(dialog.getByRole('radio', { name: previousChannel, exact: true })).toBeChecked();
      await dialog.getByRole('radio', { name: channel, exact: true }).check();
      await dialog.getByRole('button', { name: 'Save Preferences' }).click();

      await expect(trigger).toContainText(`Reminder: ${channel}`);
      await expect.poll(async () => (await readEvent(request)).registration.readiness.reminderChannel).toBe(channel);
      await page.reload();
      await expect(trigger).toContainText(`Reminder: ${channel}`);
      previousChannel = channel;
    }
  });
});

test.describe('Registration status', () => {
  test('requires confirmation, then cancels and restores the registration and ticket', async ({ page, request }) => {
    const { going } = initial.event;
    const cancel = page.getByText('canceling your registration', { exact: true });
    const dialog = page.getByRole('dialog', { name: 'Cancel Registration' });
    await cancel.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await readEvent(request)).registration.status).toBe('going');

    await cancel.click();
    await dialog.getByRole('button', { name: 'Cancel Registration', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('button', { name: /ticket qr code/i })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: `${going.totalCount - 1} Going` })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('cancelled');
    expect((await readTicket(request)).status).toBe('cancelled');

    await page.reload();
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('button', { name: /ticket qr code/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${going.totalCount} Going` })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');
    expect((await readTicket(request)).status).toBe('valid');
  });
});

test.describe('Event communication', () => {
  test('validates an email and stores a valid invitation', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const dialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const email = dialog.getByLabel('Email', { exact: true });
    const submit = dialog.getByRole('button', { name: 'Send Invite' });

    await email.fill('invalid-email');
    await submit.click();
    await expect(dialog.getByText('Please provide a valid email address.', { exact: true })).toBeVisible();
    expect((await readEvent(request)).registration.invitedEmails).toEqual([]);

    const recipient = 'ruby-guest@example.com';
    await email.fill(recipient);
    await submit.click();
    await expect(dialog.getByRole('status')).toHaveText('Invitation sent.');
    expect((await readEvent(request)).registration.invitedEmails).toEqual([recipient]);
  });

  for (const form of [
    {
      title: 'Contact the Host',
      label: 'Message',
      button: 'Send Message',
      error: 'Message cannot be empty.',
      success: 'Message sent.',
      endpoint: 'contact-host',
      field: 'message',
      value: 'Is there step-free access to the meetup room?',
    },
    {
      title: 'Report Event',
      label: 'Reason',
      button: 'Submit Report',
      error: 'Reason cannot be empty.',
      success: 'Report submitted.',
      endpoint: 'report',
      field: 'reason',
      value: 'The listed venue address needs checking.',
    },
  ]) {
    test(`${form.title} rejects blank input and persists a valid submission`, async ({ page, request }) => {
      await page.getByText(form.title, { exact: true }).click();
      const dialog = page.getByRole('dialog', { name: form.title });
      const field = dialog.getByLabel(form.label, { exact: true });
      const submit = dialog.getByRole('button', { name: form.button });
      const endpoint = `${eventApiUrl}/${form.endpoint}`;

      await field.fill('   ');
      await submit.click();
      await expect(dialog.getByText(form.error, { exact: true })).toBeVisible();
      const invalidResponse = await request.get(endpoint);
      await expect(invalidResponse).toBeOK();
      expect(await invalidResponse.json()).toEqual({ entries: [] });

      await field.fill(form.value);
      await submit.click();
      await expect(dialog.getByRole('status')).toHaveText(form.success);
      const response = await request.get(endpoint);
      await expect(response).toBeOK();
      expect(await response.json()).toEqual({
        entries: [expect.objectContaining({ [form.field]: form.value })],
      });
    });
  }
});
