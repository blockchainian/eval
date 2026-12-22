import { expect, test } from './support/event-test';

test.describe('Mutations', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('Community subscription', () => {
    test('toggles off and on, and persists', async ({ page, mockApi }) => {
      const subscriptionToggle = page.getByRole('button', { name: /^Subscribe to/ });
      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'true');

      await subscriptionToggle.click();
      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');
      await expect
        .poll(async () => (await mockApi.fetchEvent()).presentedBy.isSubscribed)
        .toBe(false);

      await page.reload();
      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');

      await subscriptionToggle.click();
      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => (await mockApi.fetchEvent()).presentedBy.isSubscribed)
        .toBe(true);
    });
  });

  test.describe('Reminder channel', () => {
    for (const reminderChannel of ['SMS', 'None'] as const) {
      test(`changes to ${reminderChannel} and persists`, async ({ page, mockApi }) => {
        const readinessRow = page.getByRole('button', { name: /Get Ready for the Event/ });

        await readinessRow.click();
        const reminderDialog = page.getByRole('dialog', { name: 'Event Reminder' });
        await expect(reminderDialog.getByRole('radio', { name: 'Email' })).toBeChecked();
        await reminderDialog.getByRole('radio', { name: reminderChannel }).check();
        await reminderDialog.getByRole('button', { name: 'Save' }).click();

        await expect(reminderDialog).toBeHidden();
        await expect(readinessRow).toContainText(`Reminder: ${reminderChannel}`);
        await expect
          .poll(async () => (await mockApi.fetchEvent()).registration.readiness.reminderChannel)
          .toBe(reminderChannel);

        await page.reload();
        await expect(readinessRow).toContainText(`Reminder: ${reminderChannel}`);
      });
    }
  });

  test.describe('Friend invitation', () => {
    test('rejects an invalid email and keeps what was typed', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      const emailField = inviteDialog.getByLabel('Email');

      await emailField.fill('not-an-email');
      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(inviteDialog.getByRole('alert')).toHaveText(
        'Please provide a valid email address.',
      );
      await expect(emailField).toHaveAttribute('aria-invalid', 'true');
      await expect(emailField).toHaveValue('not-an-email');
      const { registration } = await mockApi.fetchEvent();
      expect(registration.invitedEmails).toEqual([]);
    });

    test('sends the invitation and lists the invited friend', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      const emailField = inviteDialog.getByLabel('Email');

      await emailField.fill('friend@example.com');
      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(inviteDialog.getByRole('status')).toHaveText(
        'Invitation sent to friend@example.com.',
      );
      await expect(emailField).toHaveValue('');
      await expect(inviteDialog.getByRole('listitem')).toHaveText(['friend@example.com']);
      const { registration } = await mockApi.fetchEvent();
      expect(registration.invitedEmails).toEqual(['friend@example.com']);
    });
  });

  test.describe('Contact the host', () => {
    test('rejects a blank message', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'Contact the Host' }).click();
      const contactDialog = page.getByRole('dialog', { name: 'Contact the Host' });

      await contactDialog.getByLabel('Message').fill('   ');
      await contactDialog.getByRole('button', { name: 'Send Message' }).click();

      await expect(contactDialog.getByRole('alert')).toHaveText('Message cannot be empty.');
      expect(await mockApi.countStoredHostMessages()).toBe(0);
    });

    test('stores the message', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'Contact the Host' }).click();
      await page.getByLabel('Message').fill('Is there parking nearby?');
      await page.getByRole('button', { name: 'Send Message' }).click();

      const sentDialog = page.getByRole('dialog', { name: 'Message Sent' });
      await expect(sentDialog).toBeVisible();
      expect(await mockApi.countStoredHostMessages()).toBe(1);

      await sentDialog.getByRole('button', { name: 'Done' }).click();
      await expect(sentDialog).toBeHidden();
    });
  });

  test.describe('Report the event', () => {
    test('rejects a blank reason', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'Report Event' }).click();
      const reportDialog = page.getByRole('dialog', { name: 'Report Event' });

      await reportDialog.getByRole('button', { name: 'Send Report' }).click();

      await expect(reportDialog.getByRole('alert')).toHaveText('Reason cannot be empty.');
      expect(await mockApi.countStoredReports()).toBe(0);
    });

    test('stores the report', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'Report Event' }).click();
      await page.getByLabel('Reason').fill('The venue address looks wrong.');
      await page.getByRole('button', { name: 'Send Report' }).click();

      await expect(page.getByRole('dialog', { name: 'Report Sent' })).toBeVisible();
      expect(await mockApi.countStoredReports()).toBe(1);
    });
  });

  test.describe('Registration', () => {
    test('stays confirmed when the cancellation is dismissed', async ({ page, mockApi }) => {
      await page.getByRole('button', { name: 'canceling your registration' }).click();
      await page.getByRole('button', { name: 'Keep It' }).click();

      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      const { registration } = await mockApi.fetchEvent();
      expect(registration.status).toBe('going');
    });

    test('cancels, persists, and can be restored', async ({ page, mockApi }) => {
      const { going: initialGoing } = await mockApi.fetchEvent();
      const confirmedHeading = page.getByRole('heading', { name: "You're In" });
      const canceledHeading = page.getByRole('heading', { name: 'Registration Canceled' });

      // Cancel
      await page.getByRole('button', { name: 'canceling your registration' }).click();
      await page.getByRole('button', { name: 'Cancel Registration' }).click();

      await expect(canceledHeading).toBeFocused();
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toBeHidden();
      await expect(
        page.getByRole('heading', { name: `${initialGoing.totalCount - 1} Going` }),
      ).toBeVisible();

      await page.reload();
      await expect(canceledHeading).toBeVisible();

      // Restore
      await page.getByRole('button', { name: 'Register Again' }).click();

      await expect(confirmedHeading).toBeFocused();
      await expect(
        page.getByRole('heading', { name: `${initialGoing.totalCount} Going` }),
      ).toBeVisible();
      const { registration } = await mockApi.fetchEvent();
      expect(registration.status).toBe('going');
    });
  });
});
