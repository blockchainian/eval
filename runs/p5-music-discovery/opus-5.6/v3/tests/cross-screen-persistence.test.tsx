import {
  fireEvent,
  renderRouter,
  screen,
  testRouter,
} from 'expo-router/testing-library';
import { ActionSheetIOS } from 'react-native';
import { useMockApiServer } from './support/mock-api-server';

describe('Persistence across Search Results and Artist Profile', () => {
  useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Follow', () => {
    it('shows a follow made on the artist profile after going back to results', async () => {
      await renderRouter('./src/app', {
        initialUrl: '/search/results?q=laufey',
      });
      expect(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      ).toBeOnTheScreen();

      await testRouter.push('/search/artist/laufey');
      const followButton = await screen.findByRole('button', {
        name: 'Follow Laufey',
      });
      await fireEvent.press(followButton);
      await testRouter.back('/search/results?q=laufey');

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeOnTheScreen();
    });
  });

  describe('Save', () => {
    it('shows an event saved in results as saved on the artist Events tab', async () => {
      await renderRouter('./src/app', {
        initialUrl: '/search/results?q=laufey',
      });
      const saveEventButton = await screen.findByRole('button', {
        name: 'Save Laufey at Madison Square Garden, New York to Library',
      });
      await fireEvent.press(saveEventButton);

      await testRouter.push('/search/artist/laufey');
      await fireEvent.press(await screen.findByRole('tab', { name: 'Events' }));

      expect(
        await screen.findByRole('button', {
          name: 'Remove Laufey at Madison Square Garden, New York from Library',
        }),
      ).toBeSelected();
    });

    it('offers to remove a track saved in results from its artist track menu', async () => {
      const showActionSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation(() => {});
      await renderRouter('./src/app', {
        initialUrl: '/search/results?q=laufey',
      });
      const saveTrackButton = await screen.findByRole('button', {
        name: 'Save From The Start to Library',
      });
      await fireEvent.press(saveTrackButton);

      await testRouter.push('/search/artist/laufey');
      const trackMenuButton = await screen.findByRole('button', {
        name: 'More options for From The Start',
      });
      await fireEvent.press(trackMenuButton);

      const [sheetOptions] = showActionSheet.mock.calls[0];
      expect(sheetOptions.options).toContain('Remove from Library');
    });
  });
});
