import path from 'node:path';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { getMockApiBaseUrl } from '@/config/env';
import {
  fetchArtistProfile,
  fetchDiscover,
  fetchPlaybackState,
  searchCatalog,
} from '@/lib/api/client';

const appDirectory = path.resolve(__dirname, '../src/app');
const resultsUrl = '/search/results?q=laufey';
const artistUrl = '/search/artist/laufey';

// Expo Router advances a virtual clock while requests use real network I/O.
configure({ asyncUtilTimeout: 5000 });

beforeEach(async () => {
  const reset = await fetch(`${getMockApiBaseUrl()}/api/reset`, { method: 'POST' });
  expect(reset.ok).toBe(true);
});

afterEach(() => {
  jest.useRealTimers();
});

async function pressButton(name: string) {
  const button = await screen.findByRole('button', { name });
  await fireEvent.press(button);
}

describe('Search home', () => {
  it('opens the live discover feed on launch and searches for the selected card', async () => {
    const discover = await fetchDiscover();
    const app = await renderRouter(appDirectory);

    await screen.findByText(discover.searchPlaceholder);
    expect(app.getPathname()).toBe('/search');
    expect(screen.getByText(discover.startBrowsing[0].title)).toBeVisible();
    expect(screen.getByText(discover.browseAll[0].title)).toBeVisible();

    const card = discover.discoverSomethingNew[1];
    await fireEvent.press(screen.getByText(card.title));
    await screen.findByText('Falling Behind');
    expect(screen.getByDisplayValue(card.query)).toBeVisible();
    expect(app.getPathname()).toBe('/search/results');
    expect(app.getSearchParams().q).toBe(card.query);
  });
});

describe('Search results', () => {
  it('updates results while typing, distinguishes no matches from empty input and cancels', async () => {
    const discover = await fetchDiscover();
    const app = await renderRouter(appDirectory, { initialUrl: '/search' });
    const searchBar = await screen.findByText(discover.searchPlaceholder);
    await fireEvent.press(searchBar);

    const input = await screen.findByDisplayValue('');
    expect(input.props.autoFocus).toBe(true);
    await fireEvent.changeText(input, 'winter');
    await screen.findByText('Winter Wonderland');

    await fireEvent.changeText(input, 'no-such-song');
    await screen.findByText('No results found');
    expect(screen.queryByText('Winter Wonderland')).toBeNull();

    await pressButton('Clear search');
    await screen.findByDisplayValue('');
    expect(screen.queryByText('No results found')).toBeNull();

    await pressButton('Cancel');
    expect(app.getPathname()).toBe('/search');
  });

  it('loads the query from a deep link without requesting the keyboard', async () => {
    const catalog = await searchCatalog('laufey');
    await renderRouter(appDirectory, { initialUrl: resultsUrl });

    const input = await screen.findByDisplayValue(catalog.query);
    expect(input.props.autoFocus).toBeFalsy();
    await screen.findByText(catalog.featuring!.heading);
    expect(screen.getByText(catalog.upcomingEvent!.subtitle)).toBeVisible();
    expect(screen.getByText(catalog.results[0].title)).toBeVisible();
  });

  it.each([
    ['Songs', 'Winter Wonderland'],
    ['Artists', 'Artist'],
    ['Albums', 'A Very Laufey Holiday'],
    ['Playlists', 'Best Laufey songs'],
    ['Profiles', 'Laufey Listeners Club'],
  ])('filters by %s and resets to all on a second press', async (label, expectedText) => {
    await renderRouter(appDirectory, { initialUrl: resultsUrl });
    const heading = 'Featuring Laufey';
    await screen.findByText(heading);

    await pressButton(label);
    await screen.findByText(expectedText);
    expect(screen.getByRole('button', { name: label, selected: true })).toBeVisible();
    expect(screen.queryByText(heading)).toBeNull();

    await pressButton(label);
    await screen.findByText(heading);
    expect(screen.getByRole('button', { name: label, selected: false })).toBeVisible();
  });

  it('shows a search error on an HTTP failure', async () => {
    const baseUrl = getMockApiBaseUrl();
    process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
    try {
      await renderRouter(appDirectory, { initialUrl: resultsUrl });
      await screen.findByText('Unable to load search results.');
      expect(screen.queryByText('No results found')).toBeNull();
    } finally {
      process.env.EXPO_PUBLIC_API_URL = baseUrl;
    }
  });
});

describe('Library changes across screens', () => {
  it('saves a song from search and removes it from the popular tracks list', async () => {
    await renderRouter(appDirectory, { initialUrl: resultsUrl });
    const saveLabel = 'Save From The Start to Library';
    const removeLabel = 'Remove From The Start from Library';
    await pressButton(saveLabel);
    await screen.findByRole('button', { name: removeLabel, selected: true });

    await pressButton('Laufey');
    await screen.findByText('Popular');
    const artist = await fetchArtistProfile('laufey');
    expect(artist.popularTracks[0].isSaved).toBe(true);

    await pressButton(removeLabel);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: removeLabel })).toBeNull();
    });
    await pressButton('Back');
    await screen.findByText('Featuring Laufey');
    expect(screen.getByRole('button', { name: saveLabel, selected: false })).toBeVisible();
    const catalog = await searchCatalog('laufey');
    expect(catalog.results[0].isSaved).toBe(false);
  });

  it('shows a saved search event on the artist page and removes it from both screens', async () => {
    await renderRouter(appDirectory, { initialUrl: resultsUrl });
    const saveLabel = 'Save Laufey to Library';
    const removeLabel = 'Remove Laufey from Library';
    await pressButton(saveLabel);
    await screen.findByRole('button', { name: removeLabel, selected: true });

    await pressButton('Laufey');
    const eventsTab = await screen.findByText('Events');
    await fireEvent.press(eventsTab);
    await screen.findByText(/Madison Square Garden/);
    const artist = await fetchArtistProfile('laufey');
    expect(artist.events[0].isSaved).toBe(true);

    await pressButton(removeLabel);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: removeLabel })).toBeNull();
    });
    await pressButton('Back');
    await screen.findByText('Featuring Laufey');
    expect(screen.getByRole('button', { name: saveLabel })).toBeVisible();
    const catalog = await searchCatalog('laufey');
    expect(catalog.upcomingEvent?.isSaved).toBe(false);
  });

  it('reflects follows and unfollows on both pages', async () => {
    await renderRouter(appDirectory, { initialUrl: resultsUrl });
    await pressButton('Follow');
    await screen.findByText('Following');

    await pressButton('Laufey');
    await screen.findByText('Popular');
    const followedArtist = await fetchArtistProfile('laufey');
    expect(followedArtist.isFollowing).toBe(true);

    await pressButton('Following');
    await screen.findByText('Follow');
    await pressButton('Back');
    await screen.findByText('Featuring Laufey');
    expect(screen.getByText('Follow')).toBeVisible();
    const catalog = await searchCatalog('laufey');
    expect(catalog.topArtist?.isFollowing).toBe(false);
  });
});

describe('Artist profile', () => {
  it('switches between the live artist sections', async () => {
    const artist = await fetchArtistProfile('laufey');
    await renderRouter(appDirectory, { initialUrl: artistUrl });

    await screen.findByText(artist.monthlyListenersLabel);
    for (const tab of artist.tabs) {
      expect(screen.getByText(tab)).toBeVisible();
    }
    await fireEvent.press(screen.getByText('Clips'));
    await screen.findByText(artist.clips[0].title);

    await fireEvent.press(screen.getByText('Events'));
    await screen.findByText(artist.events[0].subtitle);

    await fireEvent.press(screen.getByText('Merch'));
    await screen.findByText(artist.merch[0].title);

    await fireEvent.press(screen.getByText('Music'));
    await screen.findByText(artist.popularTracks[0].playCountDisplay);
  });

  it('starts the first track, pauses, and toggles a selected track', async () => {
    const artist = await fetchArtistProfile('laufey');
    const [firstTrack, secondTrack] = artist.popularTracks;
    await renderRouter(appDirectory, { initialUrl: artistUrl });

    await pressButton('Play');
    await screen.findByRole('button', { name: 'Pause' });
    const playing = await fetchPlaybackState();
    expect(playing).toMatchObject({ activeTrackId: firstTrack.id, isPlaying: true });

    await pressButton('Pause');
    await screen.findByRole('button', { name: 'Play' });
    const paused = await fetchPlaybackState();
    expect(paused.isPlaying).toBe(false);

    await pressButton(secondTrack.title);
    await screen.findByRole('button', { name: 'Pause' });
    expect(screen.getByText(secondTrack.title)).toHaveStyle({ color: '#1ED860' });
    const selected = await fetchPlaybackState();
    expect(selected).toMatchObject({ activeTrackId: secondTrack.id, isPlaying: true });

    await pressButton(secondTrack.title);
    await screen.findByRole('button', { name: 'Play' });
    const stopped = await fetchPlaybackState();
    expect(stopped).toMatchObject({ activeTrackId: secondTrack.id, isPlaying: false });
  });

  it('toggles shuffle on the server and the control', async () => {
    await renderRouter(appDirectory, { initialUrl: artistUrl });

    for (const enabled of [true, false]) {
      await pressButton('Shuffle');
      await screen.findByRole('button', { name: 'Shuffle', selected: enabled });
      const playback = await fetchPlaybackState();
      expect(playback.shuffleEnabled).toBe(enabled);
    }
  });
});
