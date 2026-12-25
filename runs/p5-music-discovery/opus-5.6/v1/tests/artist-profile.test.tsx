import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { colors } from '@/theme';
import { setUpMockApi } from './support/mock-api';
import { watchActionMenus, watchAlerts } from './support/native-ui';
import { getTextIn, renderApp } from './support/render-app';

const FIRST_TRACK_ID = 'track_from_the_start';
const SECOND_TRACK_ID = 'track_winter_wonderland';
const EVENT_ID = 'event_laufey_msg_dec12';

async function openArtist() {
  await renderApp('/search/artist/laufey');
  await screen.findByTestId('play');
}

describe('Artist Profile', () => {
  const mockApi = setUpMockApi();

  it('shows the artist and popular tracks from the API', async () => {
    await openArtist();

    expect(screen.getByText('Laufey')).toBeOnTheScreen();
    expect(screen.getByText('36.2M monthly listeners')).toBeOnTheScreen();
    expect(getTextIn(`track-${FIRST_TRACK_ID}`, 'From The Start')).toBeOnTheScreen();
    expect(getTextIn(`track-${FIRST_TRACK_ID}`, '937,554,546')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^track-(?!overflow-)/)).toHaveLength(5);
  });

  it('goes back to Search Home when opened from a link', async () => {
    await openArtist();

    await fireEvent.press(screen.getByTestId('artist-back'));

    await waitFor(() => expect(screen).toHavePathname('/search'));
    expect(await screen.findByTestId('search-bar')).toBeOnTheScreen();
  });

  it('opens a native preview from the clip thumbnail', async () => {
    const showAlert = watchAlerts();
    await openArtist();

    await fireEvent.press(screen.getByTestId('clip-preview'));

    expect(showAlert).toHaveBeenCalledWith('Behind the Scenes at Studio', '0:28');
  });

  it('follows the artist from the header menu', async () => {
    const actionMenus = watchActionMenus();
    await openArtist();

    await fireEvent.press(screen.getByTestId('artist-overflow'));
    await actionMenus.choose('Follow');

    await waitFor(() => expect(getTextIn('follow-laufey', 'Following')).toBeOnTheScreen());
    await waitFor(async () => expect((await mockApi.readArtist()).isFollowing).toBe(true));
  });

  describe('tabs', () => {
    it.each([
      { tabLabel: 'Clips', sectionText: 'Lover Girl Acoustic Preview' },
      { tabLabel: 'Events', sectionText: 'Event • Royal Albert Hall, London' },
      { tabLabel: 'Merch', sectionText: 'From The Start Canvas Tote' },
    ])('switches from Music to $tabLabel and back', async ({ tabLabel, sectionText }) => {
      await openArtist();
      expect(screen.getByTestId('artist-tab-Music')).toBeSelected();

      await fireEvent.press(screen.getByTestId(`artist-tab-${tabLabel}`));
      expect(await screen.findByText(sectionText)).toBeOnTheScreen();
      expect(screen.getByTestId(`artist-tab-${tabLabel}`)).toBeSelected();
      expect(screen.queryByTestId(`track-${FIRST_TRACK_ID}`)).toBeNull();

      await fireEvent.press(screen.getByTestId('artist-tab-Music'));
      expect(await screen.findByTestId(`track-${FIRST_TRACK_ID}`)).toBeOnTheScreen();
      expect(screen.queryByText(sectionText)).toBeNull();
    });

    it('saves an event', async () => {
      await openArtist();
      await fireEvent.press(screen.getByTestId('artist-tab-Events'));
      const saveEvent = await screen.findByTestId(`save-${EVENT_ID}`);
      expect(saveEvent).not.toBeSelected();

      await fireEvent.press(saveEvent);

      await waitFor(() => expect(screen.getByTestId(`save-${EVENT_ID}`)).toBeSelected());
      await waitFor(async () => {
        const { events } = await mockApi.readArtist();
        expect(events.find((event) => event.id === EVENT_ID)?.isSaved).toBe(true);
      });
    });
  });

  describe('playback', () => {
    it('starts the first track, then pauses it', async () => {
      await openArtist();

      await fireEvent.press(screen.getByTestId('play'));
      await waitFor(() => expect(screen.getByTestId('play')).toHaveAccessibleName('Pause Laufey'));
      await waitFor(async () =>
        expect(await mockApi.readPlayback()).toEqual({
          activeTrackId: FIRST_TRACK_ID,
          isPlaying: true,
          shuffleEnabled: false,
        }),
      );

      await fireEvent.press(screen.getByTestId('play'));
      await waitFor(() => expect(screen.getByTestId('play')).toHaveAccessibleName('Play Laufey'));
      await waitFor(async () =>
        expect(await mockApi.readPlayback()).toMatchObject({
          activeTrackId: FIRST_TRACK_ID,
          isPlaying: false,
        }),
      );
    });

    it('turns shuffle on', async () => {
      await openArtist();

      await fireEvent.press(screen.getByTestId('shuffle'));

      await waitFor(() => expect(screen.getByTestId('shuffle')).toBeSelected());
      await waitFor(async () =>
        expect(await mockApi.readPlayback()).toMatchObject({ shuffleEnabled: true }),
      );
    });

    it('plays the tapped track and highlights its title', async () => {
      await openArtist();

      await fireEvent.press(screen.getByTestId(`track-${SECOND_TRACK_ID}`));

      await waitFor(() =>
        expect(getTextIn(`track-${SECOND_TRACK_ID}`, 'Winter Wonderland')).toHaveStyle({
          color: colors.accent,
        }),
      );
      expect(getTextIn(`track-${FIRST_TRACK_ID}`, 'From The Start')).not.toHaveStyle({
        color: colors.accent,
      });
      await waitFor(async () =>
        expect(await mockApi.readPlayback()).toMatchObject({
          activeTrackId: SECOND_TRACK_ID,
          isPlaying: true,
        }),
      );
    });
  });

  describe('errors', () => {
    it('reports an unknown artist', async () => {
      await renderApp('/search/artist/nobody');

      expect(await screen.findByText('Artist unavailable')).toBeOnTheScreen();
      expect(screen.queryByTestId('play')).toBeNull();
    });

    it('undoes a follow that the server never received', async () => {
      const showAlert = watchAlerts();
      await openArtist();
      await mockApi.disconnectApp();

      await fireEvent.press(screen.getByTestId('follow-laufey'));

      await waitFor(() => expect(showAlert).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(getTextIn('follow-laufey', 'Follow')).toBeOnTheScreen());
      expect((await mockApi.readArtist()).isFollowing).toBe(false);
    });
  });
});
