import {
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { ActionSheetIOS } from 'react-native';
import { useMockApiServer } from './support/mock-api';
import { renderApp } from './support/render-app';

const WAIT_OPTIONS = { timeout: 4000 };

describe('Search Results screen', () => {
  useMockApiServer();

  describe('searching', () => {
    it('renders the live matches for the route query', async () => {
      await renderApp('/search/results?q=laufey');

      expect(
        await screen.findByText('From The Start', {}, WAIT_OPTIONS),
      ).toBeTruthy();
      expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeTruthy();
    });

    it('queries the API as the user types', async () => {
      await renderApp('/search/results');
      const searchInput = screen.getByLabelText('Search query');

      await fireEvent.changeText(searchInput, 'falling');

      expect(
        await screen.findByText('Falling Behind', {}, WAIT_OPTIONS),
      ).toBeTruthy();
    });

    it('shows an empty state when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found.', {}, WAIT_OPTIONS),
      ).toBeTruthy();
    });

    it('shows an error when the search request fails', async () => {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = `${apiUrl}/missing`;

      await renderApp('/search/results?q=laufey');

      expect(
        await screen.findByText(
          'Unable to load search results.',
          {},
          WAIT_OPTIONS,
        ),
      ).toBeTruthy();
      process.env.EXPO_PUBLIC_API_URL = apiUrl;
    });

    it('clears the query with the clear button', async () => {
      await renderApp('/search/results?q=laufey');
      await screen.findByText('From The Start', {}, WAIT_OPTIONS);

      await fireEvent.press(screen.getByLabelText('Clear search'));

      expect(screen.getByLabelText('Search query').props.value).toBe('');
      expect(screen.queryByText('From The Start')).toBeNull();
    });

    it('returns to the search home on Cancel', async () => {
      const app = await renderApp('/search/results?q=laufey');

      await fireEvent.press(screen.getByText('Cancel'));

      await waitFor(() => {
        expect(app.getPathname()).toBe('/search');
      });
    });
  });

  describe('filter chips', () => {
    it.each([
      ['Songs', 'Winter Wonderland', 'A Very Laufey Holiday'],
      ['Artists', 'Follow', 'From The Start'],
      ['Albums', 'A Very Laufey Holiday', 'From The Start'],
      ['Playlists', 'Laufey Radio', 'From The Start'],
      ['Profiles', 'Laufey Listeners Club', 'From The Start'],
    ])('narrows the results to %s', async (label, shownText, hiddenText) => {
      await renderApp('/search/results?q=laufey');
      const chip = await screen.findByText(label, {}, WAIT_OPTIONS);

      await fireEvent.press(chip);

      await waitFor(() => {
        expect(screen.queryByText(hiddenText)).toBeNull();
        expect(screen.getByText(shownText)).toBeTruthy();
      }, WAIT_OPTIONS);
    });

    it('resets to all results when the active chip is pressed again', async () => {
      await renderApp('/search/results?q=laufey');
      const chip = await screen.findByText('Albums', {}, WAIT_OPTIONS);
      await fireEvent.press(chip);
      await waitFor(() => {
        expect(screen.queryByText('From The Start')).toBeNull();
      }, WAIT_OPTIONS);

      await fireEvent.press(screen.getByText('Albums'));

      expect(
        await screen.findByText('From The Start', {}, WAIT_OPTIONS),
      ).toBeTruthy();
    });
  });

  describe('result actions', () => {
    it('toggles the artist follow state', async () => {
      await renderApp('/search/results?q=laufey');
      const followButton = await screen.findByText('Follow', {}, WAIT_OPTIONS);

      await fireEvent.press(followButton);

      expect(
        await screen.findByText('Following', {}, WAIT_OPTIONS),
      ).toBeTruthy();
    });

    it('toggles the saved state of a result', async () => {
      await renderApp('/search/results?q=laufey');
      const saveButton = await screen.findByLabelText(
        'Save From The Start to Library',
        {},
        WAIT_OPTIONS,
      );

      await fireEvent.press(saveButton);

      expect(
        await screen.findByLabelText(
          'Remove From The Start from Library',
          {},
          WAIT_OPTIONS,
        ),
      ).toBeTruthy();
    });

    it('saves a result from its overflow menu', async () => {
      // The native action sheet has no JS UI, so pick the first option for it.
      const actionSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation((_options, selectOption) => selectOption(0));
      await renderApp('/search/results?q=laufey');
      const overflowButton = await screen.findByLabelText(
        'More options for Lover Girl',
        {},
        WAIT_OPTIONS,
      );

      await fireEvent.press(overflowButton);

      expect(actionSheet.mock.calls[0]?.[0].options).toEqual([
        'Save to Library',
        'Go to Artist',
        'Cancel',
      ]);
      expect(
        await screen.findByLabelText(
          'Remove Lover Girl from Library',
          {},
          WAIT_OPTIONS,
        ),
      ).toBeTruthy();
      actionSheet.mockRestore();
    });
  });
});
