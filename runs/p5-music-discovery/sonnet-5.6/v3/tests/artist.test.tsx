import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useMockApiServer } from './support/mock-api-server';
import { captureActionSheets, renderApp } from './support/render-app';

const FIRST_TRACK_ID = 'track_from_the_start';
const THIRD_TRACK_ID = 'track_lover_girl';
const FIRST_EVENT_ID = 'event_laufey_msg_dec12';

async function openArtistProfile() {
  const app = await renderApp('/search/artist/laufey');
  await screen.findByText('36.2M monthly listeners');
  return app;
}

describe('Artist profile', () => {
  useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders the live artist header and popular tracks', async () => {
    await openArtistProfile();

    expect(screen.getByText('Popular')).toBeOnTheScreen();
    expect(screen.getByText('From The Start')).toBeOnTheScreen();
    expect(screen.getByText('937,554,546')).toBeOnTheScreen();
    for (const tabLabel of ['Music', 'Clips', 'Events', 'Merch']) {
      expect(screen.getByRole('tab', { name: tabLabel })).toBeOnTheScreen();
    }
  });

  it('switches the content section with the tabs', async () => {
    await openArtistProfile();

    await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
    expect(screen.getByText('Behind the Scenes at Studio')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
    expect(screen.getByText('$34.00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
    expect(screen.getByText('Popular')).toBeOnTheScreen();
  });

  it('starts the first track from Play and pauses it again', async () => {
    await openArtistProfile();

    await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
    const pauseButton = await screen.findByRole('button', { name: 'Pause' });
    expect(screen.getByTestId(`track-${FIRST_TRACK_ID}`)).toBeSelected();

    await fireEvent.press(pauseButton);
    expect(
      await screen.findByRole('button', { name: 'Play' }),
    ).toBeOnTheScreen();
  });

  it('toggles shuffle', async () => {
    await openArtistProfile();

    await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();
    });
  });

  it('highlights a tapped track and pauses it on a second tap', async () => {
    await openArtistProfile();

    await fireEvent.press(screen.getByTestId(`track-${THIRD_TRACK_ID}`));
    await screen.findByRole('button', { name: 'Pause' });
    expect(screen.getByText('Lover Girl')).toHaveStyle({ color: '#1ED860' });

    await fireEvent.press(screen.getByTestId(`track-${THIRD_TRACK_ID}`));
    await screen.findByRole('button', { name: 'Play' });
    expect(screen.getByTestId(`track-${THIRD_TRACK_ID}`)).toBeSelected();
  });

  it('saves a track from its action menu', async () => {
    const actionSheets = captureActionSheets();
    await openArtistProfile();
    const menuButton = screen.getByRole('button', {
      name: 'More options for From The Start',
    });

    await fireEvent.press(menuButton);
    await actionSheets.chooseOption('Save to Library');
    await waitFor(() => {
      expect(screen.getByTestId(`track-${FIRST_TRACK_ID}`)).toHaveAccessibilityValue(
        { text: 'Saved to Library' },
      );
    });

    await fireEvent.press(
      screen.getByRole('button', { name: 'More options for From The Start' }),
    );
    expect(actionSheets.getOptionLabels()).toContain('Remove from Library');
  });

  it('shows the live saved state of events', async () => {
    await fetch(
      `${process.env.EXPO_PUBLIC_API_URL}/api/library/saved/${FIRST_EVENT_ID}`,
      { method: 'POST' },
    );
    await openArtistProfile();

    await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));

    expect(screen.getByTestId(`save-${FIRST_EVENT_ID}`)).toBeSelected();
  });

  it('returns to Search from the back button', async () => {
    const app = await openArtistProfile();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => {
      expect(app.getPathname()).toBe('/search');
    });
  });
});
