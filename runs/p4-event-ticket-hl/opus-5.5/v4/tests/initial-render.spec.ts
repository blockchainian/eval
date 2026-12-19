import { expect } from '@playwright/test';
import { test } from './support/mock-api';

test.describe('Event page initial render', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders the header with desktop navigation', async ({ page }) => {
    const header = page.getByRole('banner');

    await expect(header.getByRole('link', { name: 'Home' })).toBeVisible();

    const primaryNav = header.getByRole('navigation', { name: 'Primary' });
    for (const name of ['Events', 'Calendars', 'Discover']) {
      await expect(primaryNav.getByRole('link', { name, exact: true })).toBeVisible();
    }

    await expect(header.getByText('12:55 PM GMT+7')).toBeVisible();
    await expect(header.getByRole('link', { name: 'Create Event' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Search' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Notifications' })).toBeVisible();
    await expect(header.getByRole('button', { name: 'Open menu' })).toBeHidden();
  });

  test('binds event title, schedule and venue from the API', async ({ page }) => {
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Ruby SG November Meetup');
    await expect(main.getByRole('link', { name: 'Featured in Singapore' })).toBeVisible();

    for (const text of ['NOV', '13', 'Wednesday, November 13', '6:30 PM - 8:30 PM GMT+8']) {
      await expect(main.getByText(text, { exact: true })).toBeVisible();
    }

    const venueLink = main.getByRole('link', { name: 'ARC 380' });
    await expect(venueLink).toHaveAttribute('href', 'https://maps.google.com/?q=ARC+380+Singapore');
    await expect(venueLink).toHaveAttribute('target', '_blank');
    await expect(main.getByText('Singapore', { exact: true }).first()).toBeVisible();
  });

  test('shows the going registration card', async ({ page }) => {
    const card = page.getByRole('region', { name: "You're In" });

    await expect(card.getByRole('heading', { level: 2, name: "You're In" })).toBeVisible();
    await expect(card.getByText('Starting in 4h 34m')).toBeVisible();
    await expect(
      card.getByText('A confirmation email has been sent to alexsmith.mobbin+1@gmail.com.'),
    ).toBeVisible();

    const calendarLink = card.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');
    await expect(calendarLink).toHaveAttribute('download');

    for (const name of [
      'Show ticket QR code',
      'Open wallet pass',
      'Invite a Friend',
      'canceling your registration',
      'Get Ready for the Event',
    ]) {
      await expect(card.getByRole('button', { name })).toBeVisible();
    }

    await expect(card.getByText('Profile Complete · Reminder: Email')).toBeVisible();
  });

  test('shows community, hosts and attendees', async ({ page }) => {
    const main = page.getByRole('main');

    await expect(main.getByText('Presented by')).toBeVisible();
    await expect(main.getByRole('link', { name: 'RubySG Meetups', exact: true })).toBeVisible();
    await expect(main.getByRole('button', { name: 'Subscribe to RubySG Meetups' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(main.getByText('Home of the Ruby community in Singapore.', { exact: false })).toBeVisible();
    await expect(main.getByRole('link', { name: 'RubySG Meetups website' })).toHaveAttribute(
      'href',
      /ruby\.sg/,
    );

    await expect(main.getByRole('heading', { level: 2, name: 'Hosted By' })).toBeVisible();
    await expect(main.getByText('Ted Johansson').first()).toBeVisible();
    await expect(main.getByText('Onur Ozer').first()).toBeVisible();
    await expect(main.getByRole('link', { name: 'Onur Ozer on X' })).toHaveAttribute(
      'href',
      'https://x.com/onurozer',
    );

    await expect(main.getByRole('heading', { level: 2, name: '37 Going' })).toBeVisible();
    for (const name of ['Elisha Tan', 'Ryan Teo', 'Mei Lin', 'Alex Smith', 'Marcus Lim', 'Rajesh Nair']) {
      await expect(main.getByRole('img', { name, exact: true }).first()).toBeVisible();
    }
    await expect(main.getByText('Elisha Tan, Ryan Teo and 35 others')).toBeVisible();

    await expect(main.getByRole('button', { name: 'Contact the Host' })).toBeVisible();
    await expect(main.getByRole('button', { name: 'Report Event' })).toBeVisible();
  });

  test('renders the about section', async ({ page }) => {
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 2, name: 'About Event' })).toBeVisible();
    await expect(main.getByText('Hi Rubyists!')).toBeVisible();
    await expect(main.getByText('Build and deploy a Rails 8 app in under 30 mins')).toBeVisible();
    await expect(main.getByRole('link', { name: 'The One Person Framework' })).toHaveAttribute(
      'href',
      'https://rubyonrails.org/doctrine',
    );
  });
});
