import { expect, test } from './support/mock-api';

test.describe('Event page', () => {
  test.describe('Initial render', () => {
    test('shows the event title, schedule, and venue', async ({ page, mockApi }) => {
      const event = await mockApi.readEvent();

      await page.goto('/');

      await expect(page).toHaveTitle(event.title);
      await expect(page.getByRole('heading', { level: 1, name: event.title })).toBeVisible();
      await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
      await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();
      await expect(page.getByRole('link', { name: event.venue.name })).toHaveAttribute(
        'href',
        event.venue.mapUrl,
      );
    });

    test('shows the community, hosts, and attendees', async ({ page, mockApi }) => {
      const { presentedBy, hostedBy, going } = await mockApi.readEvent();

      await page.goto('/');

      const communitySection = page.getByRole('region', { name: 'Presented by' });
      await expect(communitySection.getByText(presentedBy.name)).toBeVisible();
      await expect(communitySection.getByText(presentedBy.description)).toBeVisible();

      const hostsSection = page.getByRole('region', { name: 'Hosted By' });
      await expect(hostsSection.getByRole('listitem')).toHaveText(hostedBy.map(({ name }) => name));

      const attendeesSection = page.getByRole('region', { name: `${going.totalCount} Going` });
      await expect(attendeesSection.getByRole('img')).toHaveCount(going.featured.length);
      await expect(attendeesSection.getByText(going.summaryText)).toBeVisible();
    });

    test('shows the confirmed registration', async ({ page, mockApi }) => {
      const { registration, schedule } = await mockApi.readEvent();

      await page.goto('/');

      const registrationCard = page.getByRole('region', { name: 'You’re In' });
      await expect(registrationCard.getByText(registration.confirmationMessage)).toBeVisible();
      await expect(registrationCard.getByText(schedule.startsInLabel)).toBeVisible();
      await expect(registrationCard.getByText(registration.readiness.summary)).toBeVisible();
    });

    test('shows every about block and the viewer clock', async ({ page, mockApi }) => {
      const [{ about }, viewer] = await Promise.all([mockApi.readEvent(), mockApi.readViewer()]);

      await page.goto('/');

      const aboutSection = page.getByRole('region', { name: about.heading });
      for (const block of about.blocks) {
        const blockText = block.segments.map(({ text }) => text).join('');
        await expect(aboutSection.getByText(blockText, { exact: true }).first()).toBeVisible();
      }
      await expect(page.getByText(viewer.clockDisplay)).toBeVisible();
    });
  });

  test.describe('Subscription', () => {
    test('toggles and persists', async ({ page, mockApi }) => {
      await page.goto('/');
      const subscriptionToggle = page.getByRole('button', { name: /subscribe to/i });
      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'true');

      await subscriptionToggle.click();

      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');
      await expect
        .poll(async () => (await mockApi.readEvent()).presentedBy.isSubscribed)
        .toBe(false);

      await page.reload();
      await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');

      await subscriptionToggle.click();
      await expect
        .poll(async () => (await mockApi.readEvent()).presentedBy.isSubscribed)
        .toBe(true);
    });
  });

  test.describe('Contact the host', () => {
    test('rejects a blank message', async ({ page, mockApi }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Contact the Host' }).click();
      const contactDialog = page.getByRole('dialog', { name: 'Contact the Host' });
      const messageField = contactDialog.getByLabel('Message');
      await messageField.fill('   ');

      await contactDialog.getByRole('button', { name: 'Send Message' }).click();

      await expect(contactDialog.getByRole('alert')).toHaveText('Message cannot be empty.');
      await expect(messageField).toHaveAttribute('aria-invalid', 'true');
      expect(await mockApi.countHostMessages()).toBe(0);
    });

    test('sends a message', async ({ page, mockApi }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Contact the Host' }).click();
      const contactDialog = page.getByRole('dialog', { name: 'Contact the Host' });
      await contactDialog.getByLabel('Message').fill('Is there parking nearby?');

      await contactDialog.getByRole('button', { name: 'Send Message' }).click();

      await expect(contactDialog.getByRole('status')).toHaveText('Your message has been sent.');
      expect(await mockApi.countHostMessages()).toBe(1);
    });
  });

  test.describe('Report event', () => {
    test('keeps an over-long reason in the field and explains the limit', async ({
      page,
      mockApi,
    }) => {
      const overlongReason = 'x'.repeat(2001);
      await page.goto('/');
      await page.getByRole('button', { name: 'Report Event' }).click();
      const reportDialog = page.getByRole('dialog', { name: 'Report Event' });
      const reasonField = reportDialog.getByLabel('Reason');
      await reasonField.fill(overlongReason);

      await reportDialog.getByRole('button', { name: 'Send Report' }).click();

      await expect(reportDialog.getByRole('alert')).toContainText('2,000 characters');
      await expect(reasonField).toHaveValue(overlongReason);
      expect(await mockApi.countReports()).toBe(0);
    });

    test('rejects an empty reason, then submits a valid one', async ({ page, mockApi }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Report Event' }).click();
      const reportDialog = page.getByRole('dialog', { name: 'Report Event' });
      const submitButton = reportDialog.getByRole('button', { name: 'Send Report' });

      await submitButton.click();
      await expect(reportDialog.getByRole('alert')).toHaveText('Reason cannot be empty.');

      await reportDialog.getByLabel('Reason').fill('The venue address is wrong.');
      await submitButton.click();

      await expect(reportDialog.getByRole('status')).toContainText('has been submitted');
      expect(await mockApi.countReports()).toBe(1);
    });
  });
});
