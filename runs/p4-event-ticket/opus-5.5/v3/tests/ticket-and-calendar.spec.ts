import { expect, test } from '@playwright/test';
import { fetchTicket, resetMockApi } from './helpers';

test.beforeEach(resetMockApi);

test.describe('Ticket QR code modal', () => {
  test('shows the QR code and attendee metadata, and closes on Escape', async ({ page }) => {
    const ticket = await fetchTicket();

    await page.goto('/');
    await page.getByRole('button', { name: 'Show ticket QR code' }).click();

    const dialog = page.getByRole('dialog', { name: ticket.eventTitle });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('img', { name: /Ticket QR code/ })).toBeVisible();
    await expect(dialog.getByText('Name', { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeName, { exact: true })).toBeVisible();
    await expect(dialog.getByText('Email', { exact: true })).toBeVisible();
    await expect(dialog.getByText(ticket.attendeeEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});

test.describe('Add to Calendar', () => {
  test('links to /api/calendar, which serves a valid .ics file', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Add to Calendar' })).toHaveAttribute(
      'href',
      '/api/calendar',
    );

    const response = await request.get('/api/calendar');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');

    const body = await response.text();
    expect(body.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(body).toContain('SUMMARY:');
  });
});
