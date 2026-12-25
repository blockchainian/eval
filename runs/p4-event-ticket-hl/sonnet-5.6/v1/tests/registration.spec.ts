import { expect, test } from '@playwright/test';
import { openHome } from './support';

test.describe('Registration', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('shows the confirmed registration', async ({ page }) => {
    const registrationCard = page.getByRole('region', { name: 'Your registration' });

    await expect(registrationCard.getByRole('heading', { name: 'You’re In' })).toBeVisible();
    await expect(registrationCard.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();
  });

  test('opens the ticket pass and closes it with Escape', async ({ page }) => {
    await page.getByRole('button', { name: 'Show ticket QR code' }).click();
    const ticketPass = page.getByRole('dialog', { name: 'Ruby SG November Meetup' });

    await expect(ticketPass.getByRole('img', { name: 'Ticket QR code for check-in' })).toBeVisible();
    await expect(ticketPass.getByText('Alex Smith')).toBeVisible();
    await expect(ticketPass.getByText('alexsmith.mobbin+1@gmail.com')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(ticketPass).toBeHidden();
  });

  test('serves the calendar file', async ({ page }) => {
    const calendarResponse = await page.request.get('/api/calendar');
    const calendarText = await calendarResponse.text();

    expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
    expect(calendarResponse.headers()['content-disposition']).toContain('attachment');
    expect(calendarText).toContain('BEGIN:VCALENDAR');
    expect(calendarText).toContain('END:VCALENDAR');
  });

  test('persists the reminder channel', async ({ page }) => {
    const reminderTrigger = page.getByRole('button', { name: /Get Ready for the Event/ });

    await reminderTrigger.click();
    await page.getByRole('button', { name: 'SMS' }).click();
    await expect(reminderTrigger).toContainText('Reminder: SMS');
    await expect(reminderTrigger).toHaveAttribute('aria-busy', 'false');

    await page.reload();
    await expect(reminderTrigger).toContainText('Reminder: SMS');
  });

  test('rejects an invalid invite email, then sends a valid one', async ({ page }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const inviteDialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const emailField = inviteDialog.getByLabel('Friend’s email');

    await emailField.fill('not-an-email');
    await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(inviteDialog.getByText('Enter a valid email address.')).toBeVisible();

    await emailField.fill('friend@example.com');
    await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(inviteDialog.getByText('Invitation sent to friend@example.com.')).toBeVisible();
  });

  test('cancels and restores the registration', async ({ page }) => {
    await page.getByRole('button', { name: 'canceling your registration' }).click();
    await page.getByRole('button', { name: 'Cancel Registration' }).click();
    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: 'You’re In' })).toBeVisible();
  });
});
