import { expect, getRegistrationCard, getVisibleText, openEventPage, test } from './support/event-page';

test.describe('Event detail page', () => {
  test('responds successfully', async ({ page }) => {
    const response = await openEventPage(page);

    expect(response?.status()).toBe(200);
  });

  test('shows the event title', async ({ page, mockEventApi }) => {
    const event = await mockEventApi.fetchEvent();

    await openEventPage(page);

    await expect(page.getByRole('heading', { level: 1, name: event.title, exact: true })).toBeVisible();
  });

  test('shows the schedule', async ({ page, mockEventApi }) => {
    const { schedule } = await mockEventApi.fetchEvent();

    await openEventPage(page);

    await expect(getVisibleText(page, schedule.displayDate)).toBeVisible();
    await expect(getVisibleText(page, schedule.displayTimeRange)).toBeVisible();
  });

  test('shows the venue', async ({ page, mockEventApi }) => {
    const { venue } = await mockEventApi.fetchEvent();

    await openEventPage(page);

    await expect(page.getByText(venue.name).filter({ visible: true }).first()).toBeVisible();
  });

  test('shows the confirmed registration', async ({ page }) => {
    await openEventPage(page);

    const registrationCard = getRegistrationCard(page);
    await expect(registrationCard.getByRole('heading', { level: 2, name: 'You’re In', exact: true })).toBeVisible();
  });

  test('shows the event description', async ({ page, mockEventApi }) => {
    const { about } = await mockEventApi.fetchEvent();

    await openEventPage(page);

    await expect(page.getByRole('heading', { level: 2, name: about.heading, exact: true })).toBeVisible();
    for (const block of about.blocks) {
      const blockText = block.segments.map((segment) => segment.text).join('');
      await expect(getVisibleText(page, blockText)).toBeVisible();
    }
  });

  test('shows the presenting community', async ({ page, mockEventApi }) => {
    const { presentedBy: community } = await mockEventApi.fetchEvent();

    await openEventPage(page);

    await expect(getVisibleText(page, community.name)).toBeVisible();
    await expect(getVisibleText(page, community.description)).toBeVisible();
  });

  test('shows every host', async ({ page, mockEventApi }) => {
    const { hostedBy: hosts } = await mockEventApi.fetchEvent();

    await openEventPage(page);

    await expect(page.getByRole('heading', { level: 2, name: 'Hosted By', exact: true })).toBeVisible();
    for (const host of hosts) {
      await expect(getVisibleText(page, host.name)).toBeVisible();
    }
  });

  test('shows the attendee count and summary', async ({ page, mockEventApi }) => {
    const { going } = await mockEventApi.fetchEvent();

    await openEventPage(page);

    const attendeeCountHeading = page.getByRole('heading', {
      level: 2,
      name: `${going.totalCount} Going`,
      exact: true,
    });
    await expect(attendeeCountHeading).toBeVisible();
    await expect(getVisibleText(page, going.summaryText)).toBeVisible();
  });
});
