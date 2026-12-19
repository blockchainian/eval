import { expect, test, type Page } from '@playwright/test';
import { readEvent, readTicket, resetMockApi } from './support/mock-api';

async function openDialog(page: Page, trigger: string, title: string) {
  await page.getByRole('button', { name: trigger, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Interactive mutations', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetMockApi(request);
    await page.goto('/');
  });

  test.afterAll(async ({ request }) => {
    await resetMockApi(request);
  });

  test.describe('community subscription', () => {
    test('toggles aria-pressed and persists to the API', async ({ page, request }) => {
      const event = await readEvent(request);
      const toggle = page.getByRole('button', { name: `Subscribe to ${event.presentedBy.name}` });
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(false);

      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(async () => (await readEvent(request)).presentedBy.isSubscribed).toBe(true);
    });
  });

  test.describe('reminder channel', () => {
    test('updates the reminder channel and persists it', async ({ page, request }) => {
      const event = await readEvent(request);
      const dialog = await openDialog(page, `${event.registration.readiness.title} ${event.registration.readiness.summary}`, event.registration.readiness.title);

      await dialog.getByRole('radio', { name: 'SMS' }).check();
      await expect(dialog.getByRole('radio', { name: 'SMS' })).toBeChecked();
      await expect.poll(async () => (await readEvent(request)).registration.readiness.reminderChannel).toBe('SMS');

      await dialog.getByRole('button', { name: 'Done' }).click();
      await page.reload();
      await expect(page.getByText('Profile Complete · Reminder: SMS')).toBeVisible();
    });
  });

  test.describe('invite a friend', () => {
    test('rejects an invalid email', async ({ page, request }) => {
      const dialog = await openDialog(page, 'Invite a Friend', 'Invite a Friend');

      await dialog.getByLabel('Friend’s email').fill('not-an-email');
      await dialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(dialog.getByRole('alert')).toHaveText('Enter a valid email address.');
      await expect(dialog.getByLabel('Friend’s email')).toHaveAttribute('aria-invalid', 'true');
      expect((await readEvent(request)).registration.invitedEmails).toEqual([]);
    });

    test('sends an invitation and lists it after reload', async ({ page, request }) => {
      const email = 'friend@example.com';
      const dialog = await openDialog(page, 'Invite a Friend', 'Invite a Friend');

      await dialog.getByLabel('Friend’s email').fill(email);
      await dialog.getByRole('button', { name: 'Send Invite' }).click();

      await expect(dialog.getByRole('status')).toHaveText(`Invitation sent to ${email}.`);
      expect((await readEvent(request)).registration.invitedEmails).toEqual([email]);

      await page.reload();
      const reopened = await openDialog(page, 'Invite a Friend', 'Invite a Friend');
      await expect(reopened.getByRole('list', { name: 'Invited friends' })).toContainText(email);
    });
  });

  test.describe('contact the host', () => {
    test('rejects an empty message', async ({ page }) => {
      const dialog = await openDialog(page, 'Contact the Host', 'Contact the Host');

      await dialog.getByLabel('Message').fill('   ');
      await dialog.getByRole('button', { name: 'Send Message' }).click();

      await expect(dialog.getByRole('alert')).toHaveText('Write a message for the host.');
    });

    test('sends a message to the host', async ({ page }) => {
      const dialog = await openDialog(page, 'Contact the Host', 'Contact the Host');

      await dialog.getByLabel('Message').fill('Is there parking near the venue?');
      await dialog.getByRole('button', { name: 'Send Message' }).click();

      await expect(dialog.getByRole('status')).toHaveText('Your message has been sent to the host.');
    });
  });

  test.describe('report event', () => {
    test('rejects an empty reason', async ({ page }) => {
      const dialog = await openDialog(page, 'Report Event', 'Report Event');

      await dialog.getByRole('button', { name: 'Submit Report' }).click();

      await expect(dialog.getByRole('alert')).toHaveText('Tell us why you are reporting this event.');
    });

    test('submits a report', async ({ page }) => {
      const dialog = await openDialog(page, 'Report Event', 'Report Event');

      await dialog.getByLabel('Reason').fill('Spam listing');
      await dialog.getByRole('button', { name: 'Submit Report' }).click();

      await expect(dialog.getByRole('status')).toHaveText('Thanks. Our team will review this event.');
    });
  });

  test.describe('registration', () => {
    test('keeps the registration when the confirmation is dismissed', async ({ page, request }) => {
      const dialog = await openDialog(page, 'canceling your registration', 'Cancel registration?');

      await dialog.getByRole('button', { name: 'Keep Registration' }).click();

      await expect(dialog).toBeHidden();
      expect((await readEvent(request)).registration.status).toBe('going');
    });

    test('cancels after confirmation and restores with Register Again', async ({ page, request }) => {
      const before = await readEvent(request);
      const dialog = await openDialog(page, 'canceling your registration', 'Cancel registration?');

      await dialog.getByRole('button', { name: 'Cancel Registration' }).click();

      await expect(page.getByRole('heading', { name: 'Registration Cancelled' })).toBeVisible();
      await expect(page.getByRole('heading', { name: `${before.going.totalCount - 1} Going` })).toBeVisible();
      await expect(page.getByRole('button', { name: /QR/ })).toHaveCount(0);
      expect((await readEvent(request)).registration.status).toBe('cancelled');
      expect((await readTicket(request)).status).toBe('cancelled');

      await page.reload();
      await page.getByRole('button', { name: 'Register Again' }).click();

      await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
      await expect(page.getByRole('heading', { name: `${before.going.totalCount} Going` })).toBeVisible();
      expect((await readEvent(request)).registration.status).toBe('going');
      expect((await readTicket(request)).status).toBe('valid');
    });
  });
});
