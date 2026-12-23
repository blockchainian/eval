import { expect, openEventPage, test } from './support/fixtures';

test.describe('Event page', () => {
  test.beforeEach(async ({ page }) => {
    await openEventPage(page);
  });

  test('shows the title, schedule and venue', async ({ page, initialEvent }) => {
    const { title, featuredIn, schedule, venue } = initialEvent;
    const venueLink = page.getByRole('link', { name: venue.name });
    const cityLine = page.getByRole('paragraph').and(page.getByText(venue.city, { exact: true }));

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(
      page.getByRole('link', { name: `${featuredIn.label} ${featuredIn.region}` }),
    ).toBeVisible();

    await expect(page.getByText(schedule.displayDate, { exact: true })).toBeVisible();
    await expect(page.getByText(schedule.displayTimeRange, { exact: true })).toBeVisible();

    await expect(venueLink).toHaveAttribute('href', venue.mapUrl);
    await expect(cityLine).toBeVisible();
  });

  test('shows the confirmed registration', async ({ page, initialEvent }) => {
    const { registration, schedule } = initialEvent;
    const registrationCard = page.getByRole('region', { name: 'Registration' });

    await expect(registrationCard.getByRole('heading', { name: "You're In" })).toBeVisible();
    await expect(registrationCard).toContainText(registration.confirmationMessage);
    await expect(registrationCard).toContainText(`Starting in ${schedule.startsInLabel}`);
  });

  test('shows the presenting community', async ({ page, initialEvent }) => {
    const { name, description, websiteUrl } = initialEvent.presentedBy;
    const communityLink = page.getByRole('link', { name, exact: true });

    await expect(communityLink).toHaveAttribute('href', websiteUrl);
    await expect(page.getByText(description, { exact: true })).toBeVisible();
  });

  test('shows every host and links only those with an X profile', async ({
    page,
    initialEvent,
  }) => {
    const hostsSection = page.getByRole('region', { name: 'Hosted By' });
    const hostNames = initialEvent.hostedBy.map((host) => host.name);
    const xProfileUrls = initialEvent.hostedBy.flatMap((host) => host.socialLinks.x ?? []);

    await expect(hostsSection.getByRole('listitem')).toContainText(hostNames);

    const hostLinks = hostsSection.getByRole('link');
    await expect(hostLinks).toHaveCount(xProfileUrls.length);
    for (const [linkIndex, xProfileUrl] of xProfileUrls.entries()) {
      await expect(hostLinks.nth(linkIndex)).toHaveAttribute('href', xProfileUrl);
    }
  });

  test('shows the attendee count, avatars and summary', async ({ page, initialEvent }) => {
    const { totalCount, featured, summaryText } = initialEvent.going;
    const goingSection = page.getByRole('region', { name: `${totalCount} Going` });

    await expect(goingSection.getByRole('img')).toHaveCount(featured.length);
    await expect(goingSection).toContainText(summaryText);
  });

  test('shows the event description with external links', async ({ page, initialEvent }) => {
    const { heading, blocks } = initialEvent.about;
    const aboutSection = page.getByRole('region', { name: heading });

    for (const block of blocks) {
      const blockText = block.segments.map((segment) => segment.text).join('');
      await expect(aboutSection).toContainText(blockText);
    }

    const linkedSegments = blocks
      .flatMap((block) => block.segments)
      .filter((segment) => segment.href !== undefined);
    expect(linkedSegments.length).toBeGreaterThan(0);

    for (const { text, href } of linkedSegments) {
      const externalLink = aboutSection.getByRole('link', { name: text });
      await expect(externalLink).toHaveAttribute('href', href ?? '');
      await expect(externalLink).toHaveAttribute('target', '_blank');
      await expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  test('marks Events as the current page in the header', async ({ page }) => {
    const primaryNavigation = page.getByRole('navigation', { name: 'Primary' });

    await expect(primaryNavigation.getByRole('link')).toHaveText([
      'Events',
      'Calendars',
      'Discover',
    ]);
    await expect(primaryNavigation.locator('[aria-current="page"]')).toHaveText('Events');
    await expect(page.getByRole('link', { name: 'Create Event' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Notifications' })).toBeVisible();
  });
});
