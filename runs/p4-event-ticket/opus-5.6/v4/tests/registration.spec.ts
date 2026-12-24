import { expect, openEventPage, readEvent, test } from './support/mock-api';

test.describe('Registration', () => {
  test.describe('Cancellation', () => {
    test('cancels after confirmation and restores with Register Again', async ({
      page,
      request,
    }) => {
      const initialEvent = await readEvent(request);
      await openEventPage(page);
      const registrationCard = page.getByRole('region', { name: 'Registration' });

      // Cancel the registration.
      await registrationCard
        .getByRole('button', { name: 'canceling your registration' })
        .click();
      await page
        .getByRole('dialog', { name: 'Cancel registration?' })
        .getByRole('button', { name: 'Cancel Registration' })
        .click();

      await expect(
        registrationCard.getByRole('heading', { name: 'Registration Canceled' }),
      ).toBeVisible();
      const cancelledEvent = await readEvent(request);
      expect(cancelledEvent.registration.status).toBe('cancelled');
      expect(cancelledEvent.going.totalCount).toBe(initialEvent.going.totalCount - 1);
      await expect(
        page.getByRole('heading', { name: `${cancelledEvent.going.totalCount} Going` }),
      ).toBeVisible();

      // Restore the registration.
      await registrationCard.getByRole('button', { name: 'Register Again' }).click();

      await expect(
        registrationCard.getByRole('heading', { name: "You're In" }),
      ).toBeVisible();
      const restoredEvent = await readEvent(request);
      expect(restoredEvent.registration.status).toBe('going');
      await expect(
        page.getByRole('heading', { name: `${initialEvent.going.totalCount} Going` }),
      ).toBeVisible();
    });

    test('keeps the registration when the confirmation is dismissed', async ({
      page,
      request,
    }) => {
      await openEventPage(page);

      await page.getByRole('button', { name: 'canceling your registration' }).click();
      const cancelDialog = page.getByRole('dialog', { name: 'Cancel registration?' });
      await cancelDialog.getByRole('button', { name: 'Keep Registration' }).click();

      await expect(cancelDialog).toBeHidden();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      const event = await readEvent(request);
      expect(event.registration.status).toBe('going');
    });
  });

  test.describe('Reminder channel', () => {
    test('saves the selected channel and shows the new summary', async ({
      page,
      request,
    }) => {
      const initialEvent = await readEvent(request);
      await openEventPage(page);
      const reminderRow = page.getByRole('button', {
        name: initialEvent.registration.readiness.title,
      });

      await reminderRow.click();
      const reminderDialog = page.getByRole('dialog', { name: 'Event Reminders' });
      await expect(
        reminderDialog.getByRole('radio', {
          name: initialEvent.registration.readiness.reminderChannel,
        }),
      ).toBeChecked();
      await reminderDialog.getByRole('radio', { name: 'SMS' }).check();
      await reminderDialog.getByRole('button', { name: 'Save Reminder' }).click();

      await expect(reminderDialog).toBeHidden();
      await expect
        .poll(async () => {
          const event = await readEvent(request);
          return event.registration.readiness.reminderChannel;
        })
        .toBe('SMS');

      const updatedEvent = await readEvent(request);
      await page.reload();
      await expect(reminderRow).toContainText(updatedEvent.registration.readiness.summary);
    });
  });

  test.describe('Invite a friend', () => {
    test('rejects an invalid email address', async ({ page, request }) => {
      await openEventPage(page);
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      const emailField = inviteDialog.getByLabel("Friend's email");

      await emailField.fill('not-an-email');
      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(inviteDialog.getByRole('alert')).toHaveText(
        'Please provide a valid email address.',
      );
      await expect(emailField).toHaveValue('not-an-email');
      const event = await readEvent(request);
      expect(event.registration.invitedEmails).toEqual([]);
    });

    test('sends the invitation and lists the invited email', async ({ page, request }) => {
      const friendEmail = 'friend@example.com';
      await openEventPage(page);
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });

      await inviteDialog.getByLabel("Friend's email").fill(friendEmail);
      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(inviteDialog.getByRole('status')).toHaveText(
        'Your invitation has been sent.',
      );
      await expect(inviteDialog.getByRole('listitem')).toHaveText([friendEmail]);
      const event = await readEvent(request);
      expect(event.registration.invitedEmails).toEqual([friendEmail]);
    });
  });
});
