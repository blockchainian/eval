import { expect, openEventPage, readEvent, readViewer, test } from './support/mock-api';

test.describe('Event detail page', () => {
  test('responds successfully and titles the page after the event', async ({
    page,
    request,
  }) => {
    const event = await readEvent(request);

    const response = await openEventPage(page);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(event.title);
  });

  test('renders the viewer clock and primary navigation', async ({ page, request }) => {
    const viewer = await readViewer(request);

    await openEventPage(page);

    const header = page.getByRole('banner');
    const primaryNavigation = header.getByRole('navigation', { name: 'Primary' });
    await expect(header.getByText(viewer.clockDisplay)).toBeVisible();
    await expect(
      primaryNavigation.getByRole('link', { name: 'Events' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  test('renders the title, schedule, and venue', async ({ page, request }) => {
    const event = await readEvent(request);

    await openEventPage(page);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1, name: event.title })).toBeVisible();
    await expect(main.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(main.getByText(event.schedule.displayTimeRange)).toBeVisible();
    await expect(
      main.getByRole('link', { name: event.venue.name }),
    ).toHaveAttribute('href', event.venue.mapUrl);
  });

  test('renders the community, hosts, and attendee count', async ({ page, request }) => {
    const event = await readEvent(request);

    await openEventPage(page);

    const community = page.getByRole('region', { name: 'Presented by' });
    await expect(community.getByText(event.presentedBy.name, { exact: true })).toBeVisible();
    await expect(community.getByText(event.presentedBy.description)).toBeVisible();

    const main = page.getByRole('main');
    for (const host of event.hostedBy) {
      await expect(main.getByText(host.name, { exact: true })).toBeVisible();
    }

    await expect(
      main.getByRole('heading', { name: `${event.going.totalCount} Going` }),
    ).toBeVisible();
    await expect(main.getByText(event.going.summaryText)).toBeVisible();
  });

  test('renders the confirmed registration state', async ({ page, request }) => {
    const event = await readEvent(request);

    await openEventPage(page);

    const registrationCard = page.getByRole('region', { name: 'Registration' });
    await expect(
      registrationCard.getByRole('heading', { name: "You're In" }),
    ).toBeVisible();
    await expect(
      registrationCard.getByText(event.registration.confirmationMessage),
    ).toBeVisible();
    await expect(registrationCard.getByText(event.schedule.startsInLabel)).toBeVisible();
  });
});
