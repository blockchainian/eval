import { Alert } from 'react-native';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { startMockApi, type MockApi } from './support/mock-api';
import { renderSearchApp, settleSearchApp } from './support/render-search-app';

const LAUFEY_RESULT_IDS = [
  'track_from_the_start',
  'album_very_laufey_holiday',
  'track_lover_girl',
  'playlist_best_laufey_songs',
  'track_santa_baby',
];

describe('Initial render and data binding', () => {
  let api: MockApi;

  beforeAll(async () => {
    api = await startMockApi();
  });

  afterAll(async () => {
    await api.stop();
  });

  beforeEach(async () => {
    await api.reset();
  });

  afterEach(async () => {
    await settleSearchApp();
    jest.restoreAllMocks();
  });

  describe('Screen 1: search home', () => {
    it('renders the live discover payload and opens results from tiles and cards', async () => {
      const app = await renderSearchApp('/search');

      expect(await screen.findByTestId('search-entry')).toHaveAccessibleName(
        'What do you want to listen to?',
      );
      expect(screen.getByText('What do you want to listen to?')).toBeOnTheScreen();
      expect(screen.getByText('Start browsing')).toBeOnTheScreen();
      expect(screen.getByText('Discover something new')).toBeOnTheScreen();
      expect(screen.getByText('Browse all')).toBeOnTheScreen();

      for (const [id, title] of [
        ['cat_music', 'Music'],
        ['cat_podcasts', 'Podcasts'],
        ['cat_audiobooks', 'Audiobooks'],
        ['cat_live_events', 'Live Events'],
      ]) {
        expect(screen.getByTestId(`browse-tile-${id}`)).toHaveTextContent(title);
      }
      for (const [id, title] of [
        ['disc_music_for_you', 'Music for you'],
        ['disc_avoidant', '#avoidant'],
        ['disc_sad_girl', '#sad girl'],
      ]) {
        expect(screen.getByTestId(`discover-card-${id}`)).toHaveTextContent(title);
      }
      expect(screen.getByTestId('browse-tile-browse_2025_music')).toHaveTextContent('2025 in Music');

      await fireEvent.press(screen.getByTestId('browse-tile-cat_music'));
      await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
      expect(app.getSearchParams()).toEqual({ q: 'laufey' });
      expect(await screen.findByTestId('top-artist-row')).toBeOnTheScreen();
    });

    it('opens results from a discover card with its query and from the search field without one', async () => {
      const app = await renderSearchApp('/search');

      await fireEvent.press(await screen.findByTestId('discover-card-disc_avoidant'));
      await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
      expect(app.getSearchParams()).toEqual({ q: 'falling behind' });
      expect(await screen.findByTestId('result-row-track_falling_behind')).toBeOnTheScreen();

      await fireEvent.press(screen.getByTestId('search-cancel'));
      await waitFor(() => expect(app.getPathname()).toBe('/search'));

      await fireEvent.press(screen.getByTestId('search-entry'));
      await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
      expect(app.getSearchParams()).toEqual({});
      expect(await screen.findByTestId('search-idle')).toBeOnTheScreen();
    });

    it('shows the camera sheet from the camera button', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderSearchApp('/search');

      await fireEvent.press(await screen.findByTestId('camera-button'));

      expect(alert).toHaveBeenCalledWith('Search with your camera', expect.any(String), expect.any(Array));
    });
  });

  describe('Screen 2: search results for laufey', () => {
    it('renders top artist, event, featuring cards and results in API order', async () => {
      await renderSearchApp('/search/results?q=laufey');

      const topArtist = await screen.findByTestId('top-artist-row');
      expect(topArtist).toHaveAccessibleName('Laufey, Artist');
      expect(screen.getByLabelText('Verified artist')).toBeOnTheScreen();
      expect(screen.getByTestId('top-artist-follow')).toHaveTextContent('Follow');
      expect(screen.getByTestId('search-input')).toHaveDisplayValue('laufey');

      const event = screen.getByTestId('event-row-event_laufey_msg_dec12');
      expect(within(event).getByLabelText('Dec 12')).toBeOnTheScreen();
      expect(event).toHaveTextContent(/Event • Madison Square Garden, New York/);

      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      for (const title of ['This Is Laufey', 'Laufey Radio', 'Pop Rising presents Best Pop Songs of 2025']) {
        expect(screen.getByText(title)).toBeOnTheScreen();
      }

      const rows = screen.getAllByTestId(/^result-row-/);
      expect(rows.map((row) => row.props.testID)).toEqual(
        LAUFEY_RESULT_IDS.map((id) => `result-row-${id}`),
      );
      expect(rows[0]).toHaveTextContent(/From The Start.*Song • Laufey/);
      expect(rows[1]).toHaveTextContent(/A Very Laufey Holiday.*Album • Laufey/);
      expect(rows[3]).toHaveTextContent(/Best Laufey songs.*Playlist/);
      expect(screen.getByTestId('more-track_from_the_start')).toBeOnTheScreen();
      expect(screen.queryByTestId('more-album_very_laufey_holiday')).toBeNull();

      for (const key of ['songs', 'artists', 'albums', 'playlists', 'profiles']) {
        expect(screen.getByTestId(`filter-${key}`)).not.toBeSelected();
      }
    });
  });

  describe('Screen 3: artist profile', () => {
    it('renders hero, monthly listeners, tabs and the five popular tracks with play counts', async () => {
      await renderSearchApp('/search/artist/laufey');

      expect(await screen.findByText('36.2M monthly listeners')).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Laufey' })).toBeOnTheScreen();
      expect(screen.getByTestId('artist-follow')).toHaveTextContent('Follow');
      expect(screen.getByText('Popular')).toBeOnTheScreen();
      expect(screen.getByTestId('artist-tab-music')).toBeSelected();

      const tracks = [
        ['track_from_the_start', '1. From The Start, 937,554,546 plays'],
        ['track_winter_wonderland', '2. Winter Wonderland, 172,661,391 plays'],
        ['track_lover_girl', '3. Lover Girl, 126,318,780 plays'],
        ['track_falling_behind', '4. Falling Behind, 454,892,464 plays'],
        ['track_santa_baby', '5. Santa Baby, 68,819,412 plays'],
      ];
      expect(screen.getAllByTestId(/^track-row-/).map((row) => row.props.testID)).toEqual(
        tracks.map(([id]) => `track-row-${id}`),
      );
      for (const [id, label] of tracks) {
        expect(screen.getByTestId(`track-row-${id}`)).toHaveAccessibleName(label);
      }
      expect(screen.getByText('937,554,546')).toBeOnTheScreen();
    });
  });
});
