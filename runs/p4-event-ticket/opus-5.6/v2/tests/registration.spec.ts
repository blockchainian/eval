import { expect, openEventPage, reloadEventPage, test } from './support/fixtures';

test.describe('Registration', () => {
  test.beforeEach(async ({ page }) => {
    await openEventPage(page);
  });

  test.describe('Cancellation', () => {
    test('keeps the registration when the confirmation is declined', async ({ page, mockApi }) => {
      const cancelDialog = page.getByRole('dialog', { name: 'Cancel Registration?' });

      await page.getByRole('button', { name: 'canceling your registration' }).click();
      await cancelDialog.getByRole('button', { name: 'Keep Registration' }).click();

      await expect(cancelDialog).toBeHidden();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();

      const { registration } = await mockApi.fetchEvent();
      expect(registration.status).toBe('going');
    });

    test('cancels and then restores the registration', async ({ page, mockApi, initialEvent }) => {
      const initialCount = initialEvent.going.totalCount;
      const goingHeading = page.getByRole('heading', { name: `${initialCount} Going` });
      const reducedGoingHeading = page.getByRole('heading', { name: `${initialCount - 1} Going` });
      const confirmedHeading = page.getByRole('heading', { name: "You're In" });
      const canceledHeading = page.getByRole('heading', { name: 'Registration Canceled' });
      const cancelDialog = page.getByRole('dialog', { name: 'Cancel Registration?' });

      // Cancel
      await page.getByRole('button', { name: 'canceling your registration' }).click();
      await cancelDialog.getByRole('button', { name: 'Cancel Registration' }).click();

      await expect(cancelDialog).toBeHidden();
      await expect(canceledHeading).toBeFocused();
      await expect(reducedGoingHeading).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toBeHidden();

      const canceledEvent = await mockApi.fetchEvent();
      expect(canceledEvent.registration.status).toBe('cancelled');

      await reloadEventPage(page);
      await expect(canceledHeading).toBeVisible();

      // Restore
      await page.getByRole('button', { name: 'Register Again' }).click();

      await expect(confirmedHeading).toBeVisible();
      await expect(goingHeading).toBeVisible();

      const restoredEvent = await mockApi.fetchEvent();
      expect(restoredEvent.registration.status).toBe('going');

      await reloadEventPage(page);
      await expect(confirmedHeading).toBeVisible();
    });
  });

  test.describe('Reminder', () => {
    test('saves the selected reminder channel', async ({ page, mockApi, initialEvent }) => {
      const { summary: initialSummary } = initialEvent.registration.readiness;
      const reminderButton = page.getByRole('button', { name: 'Get Ready for the Event' });
      const reminderDialog = page.getByRole('dialog', { name: 'Event Reminders' });
      const smsOption = reminderDialog.getByRole('radio', { name: 'SMS' });

      await expect(reminderButton).toContainText(initialSummary);

      await reminderButton.click();
      await expect(reminderDialog.getByRole('radio')).toHaveCount(3);
      await smsOption.check();
      await reminderDialog.getByRole('button', { name: 'Save' }).click();

      await expect(reminderDialog).toBeHidden();
      await expect
        .poll(async () => (await mockApi.fetchEvent()).registration.readiness.reminderChannel)
        .toBe('SMS');

      const { registration } = await mockApi.fetchEvent();
      await expect(reminderButton).toContainText(registration.readiness.summary);

      await reloadEventPage(page);
      await expect(reminderButton).toContainText(registration.readiness.summary);
      await reminderButton.click();
      await expect(smsOption).toBeChecked();
    });
  });

  test.describe('Invitation', () => {
    test('rejects an invalid email and sends an invite to a valid one', async ({
      page,
      mockApi,
    }) => {
      const invalidEmail = 'not-an-email';
      const friendEmail = 'friend@example.com';
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      const emailField = inviteDialog.getByRole('textbox', { name: 'Email address' });
      const sendButton = inviteDialog.getByRole('button', { name: 'Send Invite' });

      await page.getByRole('button', { name: 'Invite a Friend' }).click();

      // Invalid input
      await emailField.fill(invalidEmail);
      await sendButton.click();

      await expect(inviteDialog.getByRole('alert')).toHaveText(
        'Please enter a valid email address.',
      );
      await expect(emailField).toHaveValue(invalidEmail);

      const eventAfterRejection = await mockApi.fetchEvent();
      expect(eventAfterRejection.registration.invitedEmails).toEqual([]);

      // Valid input
      await emailField.fill(friendEmail);
      await sendButton.click();

      await expect(inviteDialog.getByRole('status')).toHaveText(
        `Invitation sent to ${friendEmail}.`,
      );

      const eventAfterInvite = await mockApi.fetchEvent();
      expect(eventAfterInvite.registration.invitedEmails).toEqual([friendEmail]);
    });
  });
});
