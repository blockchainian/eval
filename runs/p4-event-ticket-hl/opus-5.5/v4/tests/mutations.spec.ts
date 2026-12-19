import { expect, type Page } from '@playwright/test';
import type { EventDetail } from '@/types/event';
import { readEvent, test } from './support/mock-api';

test.describe('Subscription toggle', () => {
  test('flips aria-pressed optimistically and persists across reloads', async ({ page, request }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Subscribe to RubySG Meetups' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    for (const subscribed of [false, true]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(subscribed);

      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed', String(subscribed));
    }
  });
});

test.describe('Reminder channel', () => {
  test('saves each channel, updates the card summary and persists', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.getByText('Profile Complete · Reminder: Email')).toBeVisible();

    const readyButton = page.getByRole('button', { name: 'Get Ready for the Event' });
    const dialog = page.getByRole('dialog', { name: 'Get Ready for the Event' });
    const channels = dialog.getByRole('radiogroup', { name: 'Reminder channel' });

    for (const channel of ['SMS', 'None'] as const) {
      await readyButton.click();
      const radio = channels.getByRole('radio', { name: channel, exact: true });

      await radio.check();
      await expect(radio).toBeChecked();
      await expect(page.getByRole('status').filter({ hasText: `Reminder set to ${channel}.` })).toBeVisible();
      await expect
        .poll(async () => (await readEvent(request)).registration.readiness.reminderChannel)
        .toBe(channel);

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page.getByText(`Profile Complete · Reminder: ${channel}`)).toBeVisible();
    }

    await page.reload();
    await expect(page.getByText('Profile Complete · Reminder: None')).toBeVisible();
    await readyButton.click();
    await expect(channels.getByRole('radio', { name: 'None', exact: true })).toBeChecked();
  });
});

interface DialogForm {
  trigger: string;
  field: string;
  submit: string;
  invalidInputs: string[];
  invalidMessage: string;
  validInput: string;
  successMessage: string;
  readPersisted?: (event: EventDetail) => unknown;
  persistedBefore?: unknown;
  persistedAfter?: unknown;
}

const dialogForms: DialogForm[] = [
  {
    trigger: 'Invite a Friend',
    field: 'Email address',
    submit: 'Send Invite',
    invalidInputs: ['', 'not-an-email'],
    invalidMessage: 'Please enter a valid email address.',
    validInput: 'friend@example.com',
    successMessage: 'Invitation sent to friend@example.com.',
    readPersisted: (event) => event.registration.invitedEmails,
    persistedBefore: [],
    persistedAfter: ['friend@example.com'],
  },
  {
    trigger: 'Contact the Host',
    field: 'Message',
    submit: 'Send Message',
    invalidInputs: [''],
    invalidMessage: 'Please enter a message.',
    validInput: 'Is there parking near the venue?',
    successMessage: 'Your message has been sent to the host.',
  },
  {
    trigger: 'Report Event',
    field: 'Reason',
    submit: 'Submit Report',
    invalidInputs: [''],
    invalidMessage: 'Please enter a reason.',
    validInput: 'This event looks like spam.',
    successMessage: 'Thanks, your report has been submitted.',
  },
];

async function submitDialogForm(page: Page, form: DialogForm, value: string): Promise<void> {
  await page.getByRole('button', { name: form.trigger }).click();
  const dialog = page.getByRole('dialog', { name: form.trigger });
  await expect(dialog).toBeVisible();

  await dialog.getByLabel(form.field).fill(value);
  await dialog.getByRole('button', { name: form.submit }).click();
}

test.describe('Dialog forms', () => {
  for (const form of dialogForms) {
    test(`${form.trigger}: rejects invalid input, then submits`, async ({ page, request }) => {
      for (const value of form.invalidInputs) {
        await page.goto('/');
        await submitDialogForm(page, form, value);
        await expect(page.getByRole('alert').filter({ hasText: form.invalidMessage })).toBeVisible();
      }

      if (form.readPersisted) {
        expect(form.readPersisted(await readEvent(request))).toEqual(form.persistedBefore);
      }

      await page.goto('/');
      await submitDialogForm(page, form, form.validInput);
      await expect(page.getByRole('status').filter({ hasText: form.successMessage })).toBeVisible();
      await expect(page.getByRole('alert').filter({ hasText: form.invalidMessage })).toHaveCount(0);

      if (form.readPersisted) {
        const readPersisted = form.readPersisted;
        await expect.poll(async () => readPersisted(await readEvent(request))).toEqual(form.persistedAfter);
      }
    });
  }
});

test.describe('Registration', () => {
  test('keep, cancel and register again persist against the API', async ({ page, request }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'canceling your registration' }).click();
    const confirm = page.getByRole('dialog', { name: 'Cancel Registration?' });
    await confirm.getByRole('button', { name: 'Keep Registration' }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole('heading', { level: 2, name: "You're In" })).toBeVisible();
    expect((await readEvent(request)).registration.status).toBe('going');

    await page.getByRole('button', { name: 'canceling your registration' }).click();
    await confirm.getByRole('button', { name: 'Cancel Registration' }).click();
    await expect(confirm).toBeHidden();
    await expectCancelled(page);
    await expect
      .poll(async () => {
        const event = await readEvent(request);
        return [event.registration.status, event.going.totalCount];
      })
      .toEqual(['cancelled', 36]);

    await page.reload();
    await expectCancelled(page);

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { level: 2, name: "You're In" })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: '37 Going' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show ticket QR code' })).toBeVisible();
    await expect
      .poll(async () => {
        const event = await readEvent(request);
        return [event.registration.status, event.going.totalCount];
      })
      .toEqual(['going', 37]);
  });
});

async function expectCancelled(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 2, name: "You're Not Going" })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register Again' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show ticket QR code' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: '36 Going' })).toBeVisible();
}
