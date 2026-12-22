import {
  expect,
  expectFieldError,
  getRegistrationCard,
  openEventPage,
  reloadEventPage,
  test,
} from './support/event-page';

test.describe('Event reminder', () => {
  test('preselects the current reminder channel', async ({ page, mockEventApi }) => {
    const { registration } = await mockEventApi.fetchEvent();
    await openEventPage(page);

    await page.getByRole('button', { name: registration.readiness.title }).click();

    const reminderDialog = page.getByRole('dialog', { name: 'Event Reminder', exact: true });
    const currentChannelRadio = reminderDialog.getByRole('radio', {
      name: registration.readiness.reminderChannel,
      exact: true,
    });
    await expect(currentChannelRadio).toBeChecked();
  });

  test('saves a new reminder channel', async ({ page, mockEventApi }) => {
    const { registration } = await mockEventApi.fetchEvent();
    await openEventPage(page);
    const registrationCard = getRegistrationCard(page);
    const reminderDialog = page.getByRole('dialog', { name: 'Event Reminder', exact: true });

    await page.getByRole('button', { name: registration.readiness.title }).click();
    await reminderDialog.getByRole('radio', { name: 'SMS', exact: true }).check();
    await reminderDialog.getByRole('button', { name: 'Save Reminder', exact: true }).click();

    await expect(reminderDialog).toBeHidden();
    await expect(registrationCard).toContainText('Reminder: SMS');
    await expect
      .poll(async () => {
        const updatedEvent = await mockEventApi.fetchEvent();
        return updatedEvent.registration.readiness.reminderChannel;
      })
      .toBe('SMS');

    await reloadEventPage(page);
    await expect(registrationCard).toContainText('Reminder: SMS');
  });
});

test.describe('Friend invitation', () => {
  test('sends an invitation to a valid email address', async ({ page, mockEventApi }) => {
    const friendEmail = 'friend@example.com';
    await openEventPage(page);
    const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend', exact: true });

    await page.getByRole('button', { name: 'Invite a Friend', exact: true }).click();
    await inviteDialog.getByRole('textbox', { name: 'Email address', exact: true }).fill(friendEmail);
    await inviteDialog.getByRole('button', { name: 'Send Invite', exact: true }).click();

    await expect(inviteDialog.getByRole('status')).toContainText('Invitation sent');
    const updatedEvent = await mockEventApi.fetchEvent();
    expect(updatedEvent.registration.invitedEmails).toEqual([friendEmail]);

    await inviteDialog.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(inviteDialog).toBeHidden();
  });

  const invalidEmails = [
    { description: 'a blank email address', enteredEmail: '' },
    { description: 'a malformed email address', enteredEmail: 'not-an-email' },
  ];

  for (const { description, enteredEmail } of invalidEmails) {
    test(`rejects ${description}`, async ({ page, mockEventApi }) => {
      await openEventPage(page);
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend', exact: true });
      const emailField = inviteDialog.getByRole('textbox', { name: 'Email address', exact: true });

      await page.getByRole('button', { name: 'Invite a Friend', exact: true }).click();
      await emailField.fill(enteredEmail);
      await inviteDialog.getByRole('button', { name: 'Send Invite', exact: true }).click();

      await expectFieldError(inviteDialog, emailField, enteredEmail);
      const unchangedEvent = await mockEventApi.fetchEvent();
      expect(unchangedEvent.registration.invitedEmails).toEqual([]);
    });
  }
});

test.describe('Registration cancellation', () => {
  test('keeps the registration when cancellation is declined', async ({ page, mockEventApi }) => {
    await openEventPage(page);
    const cancellationDialog = page.getByRole('dialog', { name: 'Cancel Registration?', exact: true });

    await page.getByRole('button', { name: 'canceling your registration', exact: true }).click();
    await cancellationDialog.getByRole('button', { name: 'Keep Registration', exact: true }).click();

    await expect(cancellationDialog).toBeHidden();
    await expect(getRegistrationCard(page).getByRole('heading', { name: 'You’re In', exact: true })).toBeVisible();
    const unchangedEvent = await mockEventApi.fetchEvent();
    expect(unchangedEvent.registration.status).toBe('going');
  });

  test('cancels the registration after confirmation', async ({ page, mockEventApi }) => {
    const initialEvent = await mockEventApi.fetchEvent();
    const remainingAttendeeCount = initialEvent.going.totalCount - 1;
    await openEventPage(page);
    const cancellationDialog = page.getByRole('dialog', { name: 'Cancel Registration?', exact: true });
    const cancelledHeading = getRegistrationCard(page).getByRole('heading', {
      level: 2,
      name: 'Registration Cancelled',
      exact: true,
    });
    const attendeeCountHeading = page.getByRole('heading', {
      level: 2,
      name: `${remainingAttendeeCount} Going`,
      exact: true,
    });

    await page.getByRole('button', { name: 'canceling your registration', exact: true }).click();
    await cancellationDialog.getByRole('button', { name: 'Cancel Registration', exact: true }).click();

    await expect(cancelledHeading).toBeVisible();
    await expect(attendeeCountHeading).toBeVisible();
    const cancelledEvent = await mockEventApi.fetchEvent();
    expect(cancelledEvent.registration.status).toBe('cancelled');
    expect(cancelledEvent.going.totalCount).toBe(remainingAttendeeCount);

    await reloadEventPage(page);
    await expect(cancelledHeading).toBeVisible();
    await expect(attendeeCountHeading).toBeVisible();
  });

  test('restores a cancelled registration with Register Again', async ({ page, mockEventApi }) => {
    const initialEvent = await mockEventApi.fetchEvent();
    await mockEventApi.cancelRegistration();
    await openEventPage(page);
    const confirmedHeading = getRegistrationCard(page).getByRole('heading', {
      level: 2,
      name: 'You’re In',
      exact: true,
    });
    const attendeeCountHeading = page.getByRole('heading', {
      level: 2,
      name: `${initialEvent.going.totalCount} Going`,
      exact: true,
    });

    await page.getByRole('button', { name: 'Register Again', exact: true }).click();

    await expect(confirmedHeading).toBeVisible();
    await expect(attendeeCountHeading).toBeVisible();
    const restoredEvent = await mockEventApi.fetchEvent();
    expect(restoredEvent.registration.status).toBe('going');
    expect(restoredEvent.going.totalCount).toBe(initialEvent.going.totalCount);

    await reloadEventPage(page);
    await expect(confirmedHeading).toBeVisible();
  });
});
