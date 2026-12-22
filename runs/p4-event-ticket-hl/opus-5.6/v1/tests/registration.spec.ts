import { readFile } from 'node:fs/promises';
import { expect, test } from './support/mock-api';

test.describe('Registration card', () => {
  test.describe('Ticket pass', () => {
    test('opens with the QR code and attendee details, and closes with Escape', async ({
      page,
      mockApi,
    }) => {
      const ticket = await mockApi.readTicket();
      await page.goto('/');
      const ticketButton = page.getByRole('button', { name: /QR/ });

      await ticketButton.click();

      const ticketDialog = page.getByRole('dialog', { name: ticket.eventTitle });
      const qrImage = ticketDialog.getByRole('img', { name: /QR code/ });
      await expect(qrImage).toBeVisible();
      await expect
        .poll(() => qrImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
        .toBeGreaterThan(0);
      await expect(ticketDialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
      await expect(ticketDialog.getByText(ticket.attendeeEmail)).toBeVisible();

      await page.keyboard.press('Escape');

      await expect(ticketDialog).toBeHidden();
      await expect(ticketButton).toBeFocused();
    });
  });

  test.describe('Calendar', () => {
    test('serves a valid calendar from the route handler', async ({ request, mockApi }) => {
      const event = await mockApi.readEvent();

      const calendarResponse = await request.get('/api/calendar');
      const calendarText = await calendarResponse.text();

      expect(calendarResponse.status()).toBe(200);
      expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
      expect(calendarResponse.headers()['content-disposition']).toContain(`${event.slug}.ics`);
      expect(calendarText).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
      expect(calendarText).toContain(`SUMMARY:${event.title}`);
    });

    test('downloads the calendar file from the card', async ({ page, mockApi }) => {
      const event = await mockApi.readEvent();
      await page.goto('/');
      const downloadStarted = page.waitForEvent('download');

      await page.getByRole('link', { name: 'Add to Calendar' }).click();

      const calendarDownload = await downloadStarted;
      const calendarPath = await calendarDownload.path();
      const calendarText = await readFile(calendarPath, 'utf-8');
      expect(calendarDownload.suggestedFilename()).toBe(`${event.slug}.ics`);
      expect(calendarText).toContain('BEGIN:VEVENT');
    });
  });

  test.describe('Reminder', () => {
    for (const reminderChannel of ['SMS', 'None']) {
      test(`switches to ${reminderChannel} and persists`, async ({ page, mockApi }) => {
        await page.goto('/');
        await page.getByRole('button', { name: /Get Ready for the Event/ }).click();
        const reminderDialog = page.getByRole('dialog', { name: 'Event Reminder' });
        await expect(reminderDialog.getByRole('radio', { name: 'Email' })).toBeChecked();

        await reminderDialog.getByRole('radio', { name: reminderChannel }).check();
        await reminderDialog.getByRole('button', { name: 'Save Reminder' }).click();

        await expect(reminderDialog).toBeHidden();
        await expect(page.getByText(`Reminder: ${reminderChannel}`)).toBeVisible();
        await expect
          .poll(async () => (await mockApi.readEvent()).registration.readiness.reminderChannel)
          .toBe(reminderChannel);

        await page.reload();
        await expect(page.getByText(`Reminder: ${reminderChannel}`)).toBeVisible();
      });
    }
  });

  test.describe('Invite a friend', () => {
    test('rejects an invalid email and keeps what was typed', async ({ page, mockApi }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      const emailField = inviteDialog.getByLabel('Email');
      await emailField.fill('not-an-email');

      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(inviteDialog.getByRole('alert')).toHaveText(
        'Please provide a valid email address.',
      );
      await expect(emailField).toHaveValue('not-an-email');
      const event = await mockApi.readEvent();
      expect(event.registration.invitedEmails).toEqual([]);
    });

    test('invites a friend and lists the invitation', async ({ page, mockApi }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Invite a Friend' }).click();
      const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
      await inviteDialog.getByLabel('Email').fill('friend@example.com');

      await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(inviteDialog.getByRole('status')).toHaveText('Your invitation has been sent.');
      await expect(inviteDialog.getByRole('listitem')).toHaveText(['friend@example.com']);
      const event = await mockApi.readEvent();
      expect(event.registration.invitedEmails).toEqual(['friend@example.com']);
    });
  });

  test.describe('Cancellation', () => {
    test('keeps the registration when the confirmation is dismissed', async ({
      page,
      mockApi,
    }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'canceling your registration' }).click();
      const confirmationDialog = page.getByRole('dialog', { name: 'Cancel your registration?' });

      await confirmationDialog.getByRole('button', { name: 'Keep Registration' }).click();

      await expect(confirmationDialog).toBeHidden();
      const event = await mockApi.readEvent();
      expect(event.registration.status).toBe('going');
    });

    test('cancels, persists, and restores with Register Again', async ({ page, mockApi }) => {
      const initialEvent = await mockApi.readEvent();
      const initialCount = initialEvent.going.totalCount;
      const confirmedHeading = page.getByRole('heading', { name: 'You’re In' });
      const cancelledHeading = page.getByRole('heading', { name: 'Registration Cancelled' });
      await page.goto('/');

      // Cancel
      await page.getByRole('button', { name: 'canceling your registration' }).click();
      await page.getByRole('button', { name: 'Cancel Registration' }).click();

      await expect(cancelledHeading).toBeFocused();
      await expect(confirmedHeading).toBeHidden();
      await expect(page.getByRole('button', { name: /QR/ })).toBeHidden();
      await expect(page.getByRole('heading', { name: `${initialCount - 1} Going` })).toBeVisible();
      const cancelledEvent = await mockApi.readEvent();
      expect(cancelledEvent.registration.status).toBe('cancelled');

      // Restore
      await page.reload();
      await page.getByRole('button', { name: 'Register Again' }).click();

      await expect(confirmedHeading).toBeFocused();
      await expect(cancelledHeading).toBeHidden();
      await expect(page.getByRole('heading', { name: `${initialCount} Going` })).toBeVisible();
      const restoredEvent = await mockApi.readEvent();
      expect(restoredEvent.registration.status).toBe('going');
    });
  });
});
