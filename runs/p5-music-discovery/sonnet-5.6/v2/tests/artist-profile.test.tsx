import { ActionSheetIOS, Alert, StyleSheet } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { fetchPlaybackState } from '@/lib/api/client';
import { colors } from '@/theme';
import { useMockApiServer } from './support/mock-api';
import { renderApp } from './support/render-app';

async function renderArtistProfile() {
  const app = await renderApp('/search/artist/laufey');
  await screen.findByText('36.2M monthly listeners');
  return app;
}

/** Picks the first entry of the next native action sheet, as a user would. */
function chooseFirstMenuOption() {
  return jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation((_options, onSelect) => onSelect(0));
}

function readTitleColor(title: string) {
  return StyleSheet.flatten(screen.getByText(title).props.style).color;
}

describe('Artist profile', () => {
  useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('content', () => {
    it('renders the live artist payload', async () => {
      await renderArtistProfile();

      expect(screen.getByRole('header', { name: 'Laufey' })).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
    });

    it('switches between the artist tabs', async () => {
      await renderArtistProfile();

      await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      expect(screen.getByText('Event • Royal Albert Hall, London')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(screen.getByText('$34.00')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
      expect(screen.getByText('Popular')).toBeTruthy();
    });

    it('saves an event from the Events tab', async () => {
      await renderArtistProfile();
      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));

      await fireEvent.press(
        screen.getByLabelText('Save event at Royal Albert Hall, London to Library'),
      );

      expect(
        await screen.findByLabelText('Remove event at Royal Albert Hall, London from Library'),
      ).toBeTruthy();
    });
  });

  describe('playback', () => {
    it('starts the first track and then pauses it', async () => {
      await renderArtistProfile();

      await fireEvent.press(screen.getByLabelText('Play'));
      await fireEvent.press(await screen.findByLabelText('Pause'));
      await screen.findByLabelText('Play');

      const playback = await fetchPlaybackState();
      expect(playback.activeTrackId).toBe('track_from_the_start');
      expect(playback.isPlaying).toBe(false);
    });

    it('toggles shuffle', async () => {
      await renderArtistProfile();

      await fireEvent.press(screen.getByLabelText('Shuffle'));

      await waitFor(() => {
        expect(screen.getByLabelText('Shuffle')).toBeSelected();
      });
      const playback = await fetchPlaybackState();
      expect(playback.shuffleEnabled).toBe(true);
    });

    it('highlights the tapped track and toggles it on a second tap', async () => {
      await renderArtistProfile();

      await fireEvent.press(screen.getByTestId('track-track_lover_girl'));
      await screen.findByLabelText('Pause');
      expect(readTitleColor('Lover Girl')).toBe(colors.playingText);

      await fireEvent.press(screen.getByTestId('track-track_lover_girl'));
      await screen.findByLabelText('Play');
      expect(readTitleColor('Lover Girl')).toBe(colors.playingText);
    });
  });

  describe('menus and navigation', () => {
    it('saves a track from its action menu', async () => {
      await renderArtistProfile();
      const actionSheet = chooseFirstMenuOption();

      await fireEvent.press(screen.getByLabelText('More options for Lover Girl'));

      await waitFor(() => {
        expect(
          screen.getByLabelText('More options for Lover Girl'),
        ).toHaveAccessibilityValue({ text: 'Saved to Library' });
      });
      await fireEvent.press(screen.getByLabelText('More options for Lover Girl'));
      expect(actionSheet.mock.lastCall?.[0].options).toContain(
        'Remove from Library',
      );
    });

    it('follows the artist from the header menu', async () => {
      await renderArtistProfile();
      chooseFirstMenuOption();

      await fireEvent.press(screen.getByLabelText('More options for Laufey'));

      expect(await screen.findByLabelText('Following Laufey')).toBeTruthy();
    });

    it('previews the clip in an alert', async () => {
      await renderArtistProfile();
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

      await fireEvent.press(screen.getByLabelText('Clip preview'));

      expect(alert).toHaveBeenCalledWith('Behind the Scenes at Studio', '0:28');
    });

    it('returns to search from a deep link', async () => {
      const app = await renderArtistProfile();

      await fireEvent.press(screen.getByLabelText('Back'));

      await waitFor(() => {
        expect(app.getPathname()).toBe('/search');
      });
    });
  });
});
