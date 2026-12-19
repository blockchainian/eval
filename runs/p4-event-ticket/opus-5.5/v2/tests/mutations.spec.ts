import { expect, test, type Page } from '@playwright/test';
import { fetchMockEvent, resetMockApi } from './support/mock-api';

test.beforeEach(async ({ page }) => {
  await resetMockApi();
  await page.goto('/');
});

test.afterAll(async () => {
  await resetMockApi();
});

function registrationCard(page: Page) {
  return page.getByRole('region', { name: 'Registration' });
}

test.describe('Community subscription', () => {
  test('toggles aria-pressed and persists to the API', async ({ page }) => {
    const subscribed = page.getByRole('button', { name: 'Subscribed' });
    await expect(subscribed).toHaveAttribute('aria-pressed', 'true');

    await subscribed.click();

    const subscribe = page.getByRole('button', { name: 'Subscribe', exact: true });
    await expect(subscribe).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await fetchMockEvent()).presentedBy.isSubscribed).toBe(false);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Subscribe', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await page.getByRole('button', { name: 'Subscribe', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Subscribed' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect.poll(async () => (await fetchMockEvent()).presentedBy.isSubscribed).toBe(true);
  });
});

test.describe('Reminder channel', () => {
  test('updates the reminder channel and persists it', async ({ page }) => {
    await registrationCard(page).getByRole('button', { name: /Get Ready for the Event/ }).click();

    const dialog = page.getByRole('dialog', { name: 'Event Reminders' });
    await expect(dialog.getByRole('radio', { name: 'Email' })).toBeChecked();

    await dialog.getByRole('radio', { name: 'SMS' }).check();
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toBeHidden();
    await expect(registrationCard(page).getByText('Reminder: SMS')).toBeVisible();
    await expect
      .poll(async () => (await fetchMockEvent()).registration.readiness.reminderChannel)
      .toBe('SMS');

    await page.reload();
    await expect(registrationCard(page).getByText('Reminder: SMS')).toBeVisible();
  });
});

test.describe('Invite a friend', () => {
  test('rejects an invalid email and records a valid invite', async ({ page }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();

    const dialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const email = dialog.getByLabel('Email address');

    await email.fill('not-an-email');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();

    await expect(dialog.getByRole('alert')).toHaveText('Enter a valid email address.');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    expect((await fetchMockEvent()).registration.invitedEmails).toEqual([]);

    await email.fill('friend@example.com');
    await dialog.getByRole('button', { name: 'Send Invite' }).click();

    await expect(dialog.getByRole('status')).toHaveText('Invitation sent to friend@example.com.');
    await expect
      .poll(async () => (await fetchMockEvent()).registration.invitedEmails)
      .toEqual(['friend@example.com']);
  });
});

test.describe('Contact the host', () => {
  test('rejects an empty message and sends a valid one', async ({ page }) => {
    await page.getByRole('button', { name: 'Contact the Host' }).click();

    const dialog = page.getByRole('dialog', { name: 'Contact the Host' });
    await dialog.getByRole('button', { name: 'Send Message' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Please write a message for the host.');

    await dialog.getByLabel('Message').fill('Is there parking near the venue?');
    await dialog.getByRole('button', { name: 'Send Message' }).click();
    await expect(dialog.getByRole('status')).toHaveText('Your message has been sent to the host.');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});

test.describe('Report event', () => {
  test('rejects an empty reason and submits a valid report', async ({ page }) => {
    await page.getByRole('button', { name: 'Report Event' }).click();

    const dialog = page.getByRole('dialog', { name: 'Report Event' });
    await dialog.getByLabel('Reason').fill('   ');
    await dialog.getByRole('button', { name: 'Submit Report' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Please describe why you are reporting this event.',
    );

    await dialog.getByLabel('Reason').fill('Spam listing');
    await dialog.getByRole('button', { name: 'Submit Report' }).click();
    await expect(dialog.getByRole('status')).toHaveText(
      'Thanks for letting us know. Our team will review this event.',
    );
  });
});

test.describe('Registration cancel and restore', () => {
  test('cancels after confirmation and registers again', async ({ page }) => {
    const initial = await fetchMockEvent();
    const card = registrationCard(page);

    await card.getByRole('button', { name: 'canceling your registration' }).click();

    const dialog = page.getByRole('dialog', { name: 'Cancel Registration?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel Registration', exact: true }).click();

    await expect(card.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: `${initial.going.totalCount - 1} Going` }),
    ).toBeVisible();
    await expect.poll(async () => (await fetchMockEvent()).registration.status).toBe('cancelled');

    await page.reload();
    await expect(card.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show ticket QR code' })).toHaveCount(0);

    await card.getByRole('button', { name: 'Register Again' }).click();

    await expect(card.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: `${initial.going.totalCount} Going` }),
    ).toBeVisible();
    await expect.poll(async () => (await fetchMockEvent()).registration.status).toBe('going');
  });

  test('keeps the registration when the confirmation is dismissed', async ({ page }) => {
    const card = registrationCard(page);

    await card.getByRole('button', { name: 'canceling your registration' }).click();
    await page.getByRole('button', { name: 'Keep Registration' }).click();

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(card.getByRole('heading', { name: "You're In" })).toBeVisible();
    expect((await fetchMockEvent()).registration.status).toBe('going');
  });
});
