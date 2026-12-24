import { expect, test } from '@playwright/test';
import { readEvent, readEventReports, readHostMessages, readTicket, resetEvent } from './event-api';

test.describe('Event mutations', () => {
  test.beforeEach(async ({ page, request }) => {
    await resetEvent(request);
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    await resetEvent(request);
  });

  test('persists changes to the community subscription', async ({ page, request }) => {
    const subscriptionButton = page.getByRole('button', { name: /^Subscribe(?:d)?$/ });
    await expect(subscriptionButton).toHaveAttribute('aria-pressed', 'true');

    await subscriptionButton.click();

    await expect(subscriptionButton).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.presentedBy.isSubscribed;
    }).toBe(false);
  });

  test('persists the selected reminder channel', async ({ page, request }) => {
    await page.getByRole('button', { name: /Get Ready for the Event/ }).click();

    const reminderDialog = page.getByRole('dialog', { name: 'Get Ready for the Event' });
    const channelSelect = reminderDialog.getByLabel('Reminder Channel');
    await expect(channelSelect).toHaveValue('Email');
    await channelSelect.selectOption('SMS');
    await reminderDialog.getByRole('button', { name: 'Save Preference' }).click();

    await expect(page.getByText('Profile Complete · Reminder: SMS', { exact: true })).toBeVisible();
    await expect.poll(async () => {
      const event = await readEvent(request);
      return event.registration.readiness.reminderChannel;
    }).toBe('SMS');
  });

  test('validates the email and saves a friend invitation', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();

    const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const emailInput = inviteDialog.getByLabel('Email', { exact: true });
    const sendInvite = inviteDialog.getByRole('button', { name: 'Send Invite' });
    await emailInput.fill('not-an-email');
    await sendInvite.click();
    await expect(inviteDialog.getByRole('alert')).toBeVisible();
    const before = await readEvent(request);
    expect(before.registration.invitedEmails).toEqual([]);

    const friendEmail = 'guest@example.com';
    await emailInput.fill(friendEmail);
    await sendInvite.click();
    await expect(page.getByText('Invitation sent.', { exact: true })).toBeVisible();
    const after = await readEvent(request);
    expect(after.registration.invitedEmails).toEqual([friendEmail]);
  });

  test('validates the message and sends it to the host', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Contact the Host' }).click();

    const contactDialog = page.getByRole('dialog', { name: 'Contact the Host' });
    const sendMessage = contactDialog.getByRole('button', { name: 'Send Message' });
    await sendMessage.click();
    await expect(contactDialog.getByRole('alert')).toBeVisible();
    const before = await readHostMessages(request);
    expect(before.messages).toEqual([]);

    const hostMessage = 'Is there step-free access to the venue?';
    await contactDialog.getByLabel('Message', { exact: true }).fill(hostMessage);
    await sendMessage.click();
    await expect(page.getByText('Message sent.', { exact: true })).toBeVisible();
    const after = await readHostMessages(request);
    expect(after.messages.map(({ message }) => message)).toEqual([hostMessage]);
  });

  test('validates the reason and files an event report', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Report Event' }).click();

    const reportDialog = page.getByRole('dialog', { name: 'Report Event' });
    const submitReport = reportDialog.getByRole('button', { name: 'Submit Report' });
    await submitReport.click();
    await expect(reportDialog.getByRole('alert')).toBeVisible();
    const before = await readEventReports(request);
    expect(before.reports).toEqual([]);

    const reportReason = 'The event listing has inaccurate access information.';
    await reportDialog.getByLabel('Reason', { exact: true }).fill(reportReason);
    await submitReport.click();
    await expect(page.getByText('Report submitted.', { exact: true })).toBeVisible();
    const after = await readEventReports(request);
    expect(after.reports.map(({ reason }) => reason)).toEqual([reportReason]);
  });

  test('confirms cancellation and restores registration and the ticket', async ({ page, request }) => {
    const initialEvent = await readEvent(request);

    await page.getByRole('button', { name: /canceling your registration/i }).click();
    const cancelDialog = page.getByRole('dialog', { name: 'Cancel Registration' });
    await expect(cancelDialog).toBeVisible();
    const unconfirmed = await readEvent(request);
    expect(unconfirmed.registration.status).toBe('going');

    await cancelDialog.getByRole('button', { name: 'Confirm Cancellation' }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toBeHidden();
    const [canceledEvent, canceledTicket] = await Promise.all([readEvent(request), readTicket(request)]);
    expect(canceledEvent.registration.status).toBe('cancelled');
    expect(canceledEvent.going.totalCount).toBe(initialEvent.going.totalCount - 1);
    expect(canceledTicket.status).toBe('cancelled');

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toBeVisible();
    const [restoredEvent, restoredTicket] = await Promise.all([readEvent(request), readTicket(request)]);
    expect(restoredEvent.registration.status).toBe('going');
    expect(restoredEvent.going.totalCount).toBe(initialEvent.going.totalCount);
    expect(restoredTicket.status).toBe('valid');
  });
});
