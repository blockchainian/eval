import { eventApiUrl, expect, fetchStoredEvent, openEventPage, test } from '../support/event-test';

test.describe('Community subscription', () => {
  test('persists the toggled state', async ({ page, request }) => {
    await openEventPage(page);
    const subscribeToggle = page.getByRole('button', { name: 'Subscribe to RubySG Meetups' });
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'true');

    await subscribeToggle.click();

    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');
    await expect
      .poll(async () => {
        const storedEvent = await fetchStoredEvent(request);
        return storedEvent.presentedBy.isSubscribed;
      })
      .toBe(false);

    await page.reload();
    await expect(subscribeToggle).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Reminder preference', () => {
  test('persists the chosen channel', async ({ page, request }) => {
    await openEventPage(page);
    const readinessButton = page.getByRole('button', { name: /Get Ready for the Event/ });

    await readinessButton.click();
    const reminderDialog = page.getByRole('dialog', { name: 'Reminder Preference' });
    await reminderDialog.getByRole('radio', { name: 'SMS' }).click();

    await expect
      .poll(async () => {
        const storedEvent = await fetchStoredEvent(request);
        return storedEvent.registration.readiness.reminderChannel;
      })
      .toBe('SMS');

    await reminderDialog.getByRole('button', { name: 'Done' }).click();
    await page.reload();
    await expect(readinessButton).toContainText('Reminder: SMS');
  });
});

test.describe('Friend invitation', () => {
  test('rejects an invalid email, then stores a valid one', async ({ page, request }) => {
    await openEventPage(page);
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const emailField = inviteDialog.getByLabel('Friend\'s email');
    const sendButton = inviteDialog.getByRole('button', { name: 'Send Invite' });

    await emailField.fill('not-an-email');
    await sendButton.click();
    await expect(inviteDialog.getByRole('alert')).toHaveText(
      'Please provide a valid email address.',
    );

    await emailField.fill('friend@example.com');
    await sendButton.click();
    await expect(inviteDialog.getByRole('status')).toHaveText('Invitation sent.');

    const storedEvent = await fetchStoredEvent(request);
    expect(storedEvent.registration.invitedEmails).toEqual(['friend@example.com']);
  });
});

test.describe('Host contact', () => {
  test('rejects an empty message, then stores a written one', async ({ page, request }) => {
    await openEventPage(page);
    await page.getByRole('button', { name: 'Contact the Host' }).click();
    const contactDialog = page.getByRole('dialog', { name: 'Contact the Host' });
    const sendButton = contactDialog.getByRole('button', { name: 'Send Message' });

    await sendButton.click();
    await expect(contactDialog.getByRole('alert')).toHaveText('Message cannot be empty.');

    await contactDialog.getByLabel('Message').fill('Is there parking nearby?');
    await sendButton.click();
    await expect(contactDialog.getByRole('status')).toHaveText('Message sent to the host.');

    // The mock API numbers messages sequentially, so a second entry proves the first was stored.
    const probeResponse = await request.post(`${eventApiUrl}/contact-host`, {
      data: { message: 'probe' },
    });
    const probeResult = await probeResponse.json();
    expect(probeResult.entry.id).toBe('msg_2');
  });
});

test.describe('Event report', () => {
  test('rejects an empty reason, then stores a written one', async ({ page, request }) => {
    await openEventPage(page);
    await page.getByRole('button', { name: 'Report Event' }).click();
    const reportDialog = page.getByRole('dialog', { name: 'Report Event' });
    const submitButton = reportDialog.getByRole('button', { name: 'Submit Report' });

    await submitButton.click();
    await expect(reportDialog.getByRole('alert')).toHaveText('Reason cannot be empty.');

    await reportDialog.getByLabel('Reason').fill('Duplicate listing');
    await submitButton.click();
    await expect(reportDialog.getByRole('status')).toHaveText('Report submitted.');

    // The mock API numbers reports sequentially, so a second entry proves the first was stored.
    const probeResponse = await request.post(`${eventApiUrl}/report`, {
      data: { reason: 'probe' },
    });
    const probeResult = await probeResponse.json();
    expect(probeResult.entry.id).toBe('rpt_2');
  });
});

test.describe('Registration', () => {
  test('cancels after confirmation and restores with Register Again', async ({ page, request }) => {
    await openEventPage(page);

    await page.getByRole('button', { name: 'canceling your registration' }).click();
    const cancelDialog = page.getByRole('dialog', { name: 'Cancel registration?' });
    await cancelDialog.getByRole('button', { name: 'Cancel Registration' }).click();

    await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
    await expect(page.getByText('36 Going')).toBeVisible();
    const cancelledEvent = await fetchStoredEvent(request);
    expect(cancelledEvent.registration.status).toBe('cancelled');

    await page.getByRole('button', { name: 'Register Again' }).click();

    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
    await expect(page.getByText('37 Going')).toBeVisible();
    const restoredEvent = await fetchStoredEvent(request);
    expect(restoredEvent.registration.status).toBe('going');
  });
});
