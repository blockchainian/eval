import { expect, test, type APIRequestContext } from '@playwright/test';
import { createInitialStoreState } from '../mock-api/fixture';
import type { EventDetail, EventTicket } from '../src/types/event';

const { event } = createInitialStoreState();
const apiBaseUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const eventUrl = `${apiBaseUrl}/api/events/${event.slug}`;

async function fetchEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventUrl);
  expect(response.ok()).toBe(true);
  return response.json();
}

test.describe('Event mutations', () => {
  test.beforeEach(async ({ page, request }) => {
    const reset = await request.post(`${apiBaseUrl}/api/reset`);
    expect(reset.ok()).toBe(true);
    await page.goto('/');
  });

  test.afterEach(async ({ request }) => {
    const reset = await request.post(`${apiBaseUrl}/api/reset`);
    expect(reset.ok()).toBe(true);
  });

  test('updates the community subscription', async ({ page, request }) => {
    const subscribed = page.getByRole('button', { name: 'Subscribed', exact: true });
    await expect(subscribed).toHaveAttribute('aria-pressed', 'true');
    await subscribed.click();

    const subscribe = page.getByRole('button', { name: 'Subscribe', exact: true });
    await expect(subscribe).toHaveAttribute('aria-pressed', 'false');
    await expect(subscribe).toBeEnabled();
    const updated = await fetchEvent(request);
    expect(updated.presentedBy.isSubscribed).toBe(false);

    await page.reload();
    await expect(subscribe).toHaveAttribute('aria-pressed', 'false');
  });

  test('saves the reminder channel', async ({ page, request }) => {
    await page.getByRole('button', { name: new RegExp(event.registration.readiness.title) }).click();
    const dialog = page.getByRole('dialog', { name: 'Reminder Preferences' });
    await dialog.getByLabel('Reminder Channel').selectOption('SMS');
    await dialog.getByRole('button', { name: 'Save Reminder' }).click();

    await expect(dialog).toBeHidden();
    const updated = await fetchEvent(request);
    expect(updated.registration.readiness.reminderChannel).toBe('SMS');
    await page.reload();
    await expect(page.getByText(updated.registration.readiness.summary)).toBeVisible();
  });

  test('validates an invitation and persists the valid address', async ({ page, request }) => {
    await page.getByRole('button', { name: 'Invite a Friend' }).click();
    const dialog = page.getByRole('dialog', { name: 'Invite a Friend' });
    const email = dialog.getByLabel('Email', { exact: true });
    const submit = dialog.getByRole('button', { name: 'Send Invite' });
    await email.fill('invalid-address');
    await submit.click();
    await expect(dialog.getByRole('alert')).toHaveText('Please provide a valid email address.');

    await email.fill('friend@example.com');
    await submit.click();
    await expect(dialog.getByRole('status')).toHaveText('Invitation sent.');
    const updated = await fetchEvent(request);
    expect(updated.registration.invitedEmails).toContain('friend@example.com');
  });

  for (const scenario of [
    { title: 'Contact the Host', field: 'Message', submit: 'Send Message', error: 'Message cannot be empty.', text: 'Is there a place to park?', success: 'Message sent.', entryPrefix: 'msg_' },
    { title: 'Report Event', field: 'Reason', submit: 'Submit Report', error: 'Reason cannot be empty.', text: 'The published venue seems incorrect.', success: 'Report submitted.', entryPrefix: 'rpt_' },
  ]) {
    test(`validates and submits the ${scenario.title} form`, async ({ page }) => {
      await page.getByRole('button', { name: scenario.title, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: scenario.title });
      const input = dialog.getByLabel(scenario.field);
      const submit = dialog.getByRole('button', { name: scenario.submit });
      await input.fill('  ');
      await submit.click();
      await expect(dialog.getByRole('alert')).toHaveText(scenario.error);

      await input.fill(scenario.text);
      const [confirmation] = await Promise.all([
        page.waitForResponse((response) => response.request().method() === 'POST' && response.url() === page.url()),
        submit.click(),
      ]);
      expect(confirmation.ok()).toBe(true);
      const actionPayload = await confirmation.text();
      expect(actionPayload).toContain(`${scenario.entryPrefix}1`);
      expect(actionPayload).toContain(scenario.text);
      await expect(dialog.getByRole('status')).toHaveText(scenario.success);
    });
  }

  test('cancels and restores the registration, attendance and ticket', async ({ page, request }) => {
    await page.getByRole('button', { name: 'canceling your registration' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cancel Registration?' });
    await dialog.getByRole('button', { name: 'Cancel Registration', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Registration Canceled' })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${event.going.totalCount - 1} Going` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ticket QR Code' })).toBeHidden();
    const cancelled = await fetchEvent(request);
    expect(cancelled.registration.status).toBe('cancelled');

    await page.getByRole('button', { name: 'Register Again' }).click();
    await expect(page.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(page.getByRole('heading', { name: `${event.going.totalCount} Going` })).toBeVisible();
    const restored = await fetchEvent(request);
    expect(restored.registration.status).toBe('going');
    const ticketResponse = await request.get(`${eventUrl}/ticket`);
    const restoredTicket: EventTicket = await ticketResponse.json();
    expect(restoredTicket.status).toBe('valid');
  });
});
