import { expect, test } from '@playwright/test';
import { fetchEvent, resetMockApi } from './support/mock-api';
import { openDialog } from './support/open-dialog';

test.beforeEach(async ({ page }) => {
  await resetMockApi();
  await page.goto('/');
});

test.afterEach(async () => {
  await resetMockApi();
});

test.describe('Community subscription', () => {
  test('persists the toggled subscription', async ({ page }) => {
    const { presentedBy } = await fetchEvent();
    const expectedSubscription = !presentedBy.isSubscribed;
    const expectedPressed = String(expectedSubscription);
    const subscribeButton = page.getByRole('button', {
      name: `Subscribe to ${presentedBy.name}`,
    });

    // The first click can land before hydration, so click only until the state flips.
    await expect(async () => {
      if ((await subscribeButton.getAttribute('aria-pressed')) !== expectedPressed) {
        await subscribeButton.click({ timeout: 1_000 });
      }

      await expect(subscribeButton).toHaveAttribute('aria-pressed', expectedPressed, {
        timeout: 1_000,
      });
    }).toPass({ timeout: 15_000 });

    await expect
      .poll(async () => (await fetchEvent()).presentedBy.isSubscribed)
      .toBe(expectedSubscription);

    await page.reload();
    await expect(subscribeButton).toHaveAttribute('aria-pressed', expectedPressed);
  });
});

test.describe('Event reminder', () => {
  test('persists the selected reminder channel', async ({ page }) => {
    const reminderButton = page.getByRole('button', { name: 'Get Ready for the Event' });
    const reminderDialog = await openDialog(page, reminderButton, 'Get Ready for the Event');

    await reminderDialog.getByRole('radio', { name: 'SMS' }).click();
    await expect(
      reminderDialog.getByRole('status').getByText('Reminder updated.'),
    ).toBeVisible();

    const { readiness } = (await fetchEvent()).registration;
    expect(readiness.reminderChannel).toBe('SMS');

    await page.reload();
    await expect(reminderButton).toHaveAccessibleName(new RegExp(readiness.summary));
  });
});

test.describe('Friend invitation', () => {
  test('rejects an invalid email and saves a valid one', async ({ page }) => {
    const friendEmail = 'friend@example.com';
    const inviteDialog = await openDialog(
      page,
      page.getByRole('button', { name: 'Invite a Friend' }),
      'Invite a Friend',
    );
    const emailField = inviteDialog.getByLabel('Email address');
    const sendInviteButton = inviteDialog.getByRole('button', { name: 'Send Invite' });

    // Invalid email
    await emailField.fill('not-an-email');
    await sendInviteButton.click();
    await expect(
      inviteDialog.getByRole('alert').getByText('Please provide a valid email address.'),
    ).toBeVisible();

    // Valid email
    await emailField.fill(friendEmail);
    await sendInviteButton.click();
    await expect(
      inviteDialog.getByRole('status').getByText(`Invitation sent to ${friendEmail}.`),
    ).toBeVisible();
    await expect(inviteDialog.getByText(friendEmail, { exact: true })).toBeVisible();

    const { registration } = await fetchEvent();
    expect(registration.invitedEmails).toEqual([friendEmail]);
  });
});

test.describe('Host contact', () => {
  test('rejects a blank message and sends a written one', async ({ page }) => {
    const contactDialog = await openDialog(
      page,
      page.getByRole('button', { name: 'Contact the Host' }),
      'Contact the Host',
    );
    const messageField = contactDialog.getByLabel('Message');
    const sendMessageButton = contactDialog.getByRole('button', { name: 'Send Message' });

    // Blank message
    await messageField.fill('   ');
    await sendMessageButton.click();
    await expect(
      contactDialog.getByRole('alert').getByText('Message cannot be empty.'),
    ).toBeVisible();

    // Written message
    await messageField.fill('Is there parking near the venue?');
    await sendMessageButton.click();
    await expect(
      contactDialog.getByRole('status').getByText('Message sent to the host.'),
    ).toBeVisible();
  });
});

test.describe('Event report', () => {
  test('rejects a blank reason and submits a written one', async ({ page }) => {
    const reportDialog = await openDialog(
      page,
      page.getByRole('button', { name: 'Report Event' }),
      'Report Event',
    );
    const reasonField = reportDialog.getByLabel('Reason');
    const submitReportButton = reportDialog.getByRole('button', { name: 'Submit Report' });

    // Blank reason
    await reasonField.fill('   ');
    await submitReportButton.click();
    await expect(
      reportDialog.getByRole('alert').getByText('Reason cannot be empty.'),
    ).toBeVisible();

    // Written reason
    await reasonField.fill('The venue address is wrong.');
    await submitReportButton.click();
    await expect(
      reportDialog.getByRole('status').getByText('Report submitted.'),
    ).toBeVisible();
  });
});

test.describe('Event registration', () => {
  test('cancels and restores the registration with the attendee count', async ({ page }) => {
    const initialCount = (await fetchEvent()).going.totalCount;
    const cancelledCount = initialCount - 1;

    // Cancel
    const cancelDialog = await openDialog(
      page,
      page.getByRole('button', { name: 'canceling your registration' }),
      'Cancel Registration?',
    );
    await cancelDialog.getByRole('button', { name: 'Cancel Registration' }).click();
    await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
    await expect(page.getByText(`${cancelledCount} Going`, { exact: true })).toBeVisible();

    const cancelledEvent = await fetchEvent();
    expect(cancelledEvent.registration.status).toBe('cancelled');
    expect(cancelledEvent.going.totalCount).toBe(cancelledCount);

    // Restore
    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
    await expect(page.getByText(`${initialCount} Going`, { exact: true })).toBeVisible();

    const restoredEvent = await fetchEvent();
    expect(restoredEvent.registration.status).toBe('going');
    expect(restoredEvent.going.totalCount).toBe(initialCount);
  });
});
