import { expect, test } from './support/event-test';

test.describe('Event page', () => {
  test.describe('Initial render', () => {
    test('shows the event heading, schedule and venue from the API', async ({
      page,
      mockApi,
    }) => {
      const event = await mockApi.fetchEvent();

      await page.goto('/');

      await expect(page).toHaveTitle(event.title);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
      await expect(page.getByRole('img', { name: `${event.title} cover` })).toBeVisible();
      await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
      await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
      await expect(page.getByText(event.schedule.startsInLabel)).toBeVisible();
      await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute(
        'href',
        event.venue.mapUrl,
      );
    });

    test('shows the viewer in the header', async ({ page, mockApi }) => {
      const viewer = await mockApi.fetchViewer();

      await page.goto('/');

      const header = page.getByRole('banner');
      await expect(header.getByText(viewer.clockDisplay)).toBeVisible();
      await expect(header.getByRole('img', { name: viewer.name })).toBeVisible();
      await expect(header.getByRole('link', { name: 'Events' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    test('shows the community, hosts and guests', async ({ page, mockApi }) => {
      const event = await mockApi.fetchEvent();

      await page.goto('/');

      await expect(page.getByRole('heading', { name: event.presentedBy.name })).toBeVisible();
      await expect(page.getByText(event.presentedBy.description)).toBeVisible();

      const hostedBySection = page.getByRole('region', { name: 'Hosted By' });
      await expect(hostedBySection.getByRole('listitem')).toHaveText(
        event.hostedBy.map((host) => host.name),
      );
      await expect(hostedBySection.getByRole('link')).toHaveCount(
        event.hostedBy.filter((host) => host.socialLinks.x).length,
      );

      const goingSection = page.getByRole('region', {
        name: `${event.going.totalCount} Going`,
      });
      await expect(goingSection.getByRole('img')).toHaveCount(event.going.featured.length);
      await expect(goingSection.getByText(event.going.summaryText)).toBeVisible();
    });

    test('shows the confirmed registration', async ({ page, mockApi }) => {
      const { registration } = await mockApi.fetchEvent();

      await page.goto('/');

      const registrationCard = page.getByRole('region', { name: "You're In" });
      await expect(registrationCard).toContainText(registration.confirmationMessage);
      await expect(registrationCard).toContainText(registration.readiness.summary);
    });

    test('opens links in the event description in a new tab', async ({ page }) => {
      await page.goto('/');

      const aboutSection = page.getByRole('region', { name: 'About Event' });
      const descriptionLink = aboutSection.getByRole('link', {
        name: 'The One Person Framework',
      });
      await expect(descriptionLink).toHaveAttribute('target', '_blank');
      await expect(descriptionLink).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  test.describe('Ticket pass', () => {
    test('shows the QR code and attendee, then closes with Escape', async ({
      page,
      mockApi,
    }) => {
      const ticket = await mockApi.fetchTicket();
      await page.goto('/');
      const ticketButton = page.getByRole('button', { name: 'Ticket QR Code' });

      await ticketButton.click();

      const ticketDialog = page.getByRole('dialog', { name: ticket.eventTitle });
      const qrCode = ticketDialog.getByRole('img', { name: /QR code/ });
      await expect(ticketDialog.getByText(ticket.attendeeName)).toBeVisible();
      await expect(ticketDialog.getByText(ticket.attendeeEmail)).toBeVisible();
      await expect(qrCode).toHaveJSProperty('naturalWidth', 400);

      await page.keyboard.press('Escape');

      await expect(ticketDialog).toBeHidden();
      await expect(ticketButton).toBeFocused();
    });
  });

  test.describe('Calendar download', () => {
    test('serves the event as an .ics file', async ({ page, mockApi }) => {
      const event = await mockApi.fetchEvent();
      await page.goto('/');
      const calendarLink = page.getByRole('link', { name: 'Add to Calendar' });
      await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

      const calendarResponse = await page.request.get('/api/calendar');
      const icsContent = await calendarResponse.text();

      expect(calendarResponse.status()).toBe(200);
      expect(calendarResponse.headers()['content-type']).toContain('text/calendar');
      expect(calendarResponse.headers()['content-disposition']).toContain(`${event.slug}.ics`);
      expect(icsContent).toMatch(/^BEGIN:VCALENDAR\r\n/);
      expect(icsContent).toContain(`SUMMARY:${event.title}`);
      expect(icsContent).toMatch(/END:VCALENDAR\r\n$/);
    });

    test('downloads when the link is clicked', async ({ page, mockApi }) => {
      const event = await mockApi.fetchEvent();
      await page.goto('/');

      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('link', { name: 'Add to Calendar' }).click();
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toBe(`${event.slug}.ics`);
    });
  });
});
