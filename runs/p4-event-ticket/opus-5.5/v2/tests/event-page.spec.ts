import { expect, test } from '@playwright/test';
import { fetchMockEvent, resetMockApi } from './support/mock-api';

test.describe('Event page initial render', () => {
  test.beforeEach(async () => {
    await resetMockApi();
  });

  test('binds event title, schedule and venue from the API', async ({ page }) => {
    const event = await fetchMockEvent();

    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.title);
    await expect(page.getByText(event.schedule.displayDate)).toBeVisible();
    await expect(page.getByText(event.schedule.displayTimeRange)).toBeVisible();

    const venueLink = page.getByRole('link', { name: new RegExp(event.venue.name) });
    await expect(venueLink).toHaveAttribute('href', event.venue.mapUrl);
    await expect(venueLink).toHaveAttribute('target', '_blank');
    await expect(venueLink).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page.getByText(`Starting in ${event.schedule.startsInLabel}`)).toBeVisible();
  });

  test('binds attendee count, hosts and community', async ({ page }) => {
    const event = await fetchMockEvent();

    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: `${event.going.totalCount} Going` }),
    ).toBeVisible();
    await expect(page.getByText(event.going.summaryText)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Featured attendees' }).getByRole('img')).toHaveCount(
      event.going.featured.length,
    );

    for (const host of event.hostedBy) {
      await expect(page.getByText(host.name, { exact: true })).toBeVisible();

      if (host.socialLinks.x) {
        await expect(page.getByRole('link', { name: `${host.name} on X` })).toHaveAttribute(
          'href',
          host.socialLinks.x,
        );
      }
    }

    const community = page.getByRole('region', { name: `Presented by ${event.presentedBy.name}` });
    await expect(community.getByText(event.presentedBy.name)).toBeVisible();
    await expect(community.getByText(event.presentedBy.description)).toBeVisible();
    await expect(
      community.getByRole('link', { name: `${event.presentedBy.name} website` }),
    ).toHaveAttribute('href', event.presentedBy.websiteUrl);
  });

  test('shows the going registration state with readiness summary', async ({ page }) => {
    const event = await fetchMockEvent();

    await page.goto('/');

    const card = page.getByRole('region', { name: 'Registration' });
    await expect(card.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(card.getByText(event.registration.confirmationMessage)).toBeVisible();
    await expect(card.getByText(event.registration.readiness.title)).toBeVisible();
    await expect(card.getByText(event.registration.readiness.summary)).toBeVisible();
  });

  test('renders about blocks with external links', async ({ page }) => {
    const event = await fetchMockEvent();

    await page.goto('/');

    await expect(page.getByRole('heading', { name: event.about.heading })).toBeVisible();

    const linkSegments = event.about.blocks
      .flatMap((block) => block.segments)
      .filter((segment) => segment.href);

    for (const segment of linkSegments) {
      const link = page.getByRole('link', { name: segment.text });
      await expect(link).toHaveAttribute('href', segment.href!);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
