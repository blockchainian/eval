import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderApp } from './support/app';
import { readSearchQueries, useTestServer, withMissingEndpoint } from './support/server';

describe('Search results', () => {
  useTestServer();

  describe('Live queries', () => {
    it('loads the first query without an empty result, updates, then clears', async () => {
      await renderApp();
      await fireEvent.press(await screen.findByTestId('search-bar'));
      const input = await screen.findByTestId('search-input');
      expect(screen.getByText('Play what you love')).toBeTruthy();

      await fireEvent.changeText(input, 'lau');
      await fireEvent.changeText(input, 'laufey');
      expect(screen.getByLabelText('Loading results')).toBeTruthy();
      expect(screen.queryByText(/Couldn't find/)).toBeNull();
      expect(screen.queryByText('Play what you love')).toBeNull();
      expect(await screen.findByTestId('top-artist-row')).toBeTruthy();
      expect(await readSearchQueries()).toEqual(['laufey']);

      await fireEvent.changeText(input, 'falling behind');
      expect(await screen.findByText('Falling Behind')).toBeTruthy();
      expect(screen.queryByTestId('top-artist-row')).toBeNull();
      expect(screen.queryByText('From The Start')).toBeNull();

      await fireEvent.changeText(input, 'not-in-catalog');
      expect(await screen.findByText(`Couldn't find "not-in-catalog"`)).toBeTruthy();
      expect(screen.queryByText('Falling Behind')).toBeNull();
      await fireEvent.press(screen.getByTestId('search-clear'));
      expect(input).toHaveDisplayValue('');
      expect(screen.getByText('Play what you love')).toBeTruthy();
    });

    it('adopts a new deep-link query while the results screen is open', async () => {
      await renderApp('/search/results');
      const input = await screen.findByTestId('search-input');
      expect(input).toHaveDisplayValue('');

      await act(() => {
        router.navigate('/search/results?q=laufey');
      });
      expect(await screen.findByTestId('top-artist-row')).toBeTruthy();
      expect(screen.getByTestId('search-input')).toHaveDisplayValue('laufey');
    });

    it('retries a failed request after the endpoint recovers', async () => {
      await withMissingEndpoint(async () => {
        await renderApp('/search/results?q=laufey');
        expect(await screen.findByText('Something went wrong')).toBeTruthy();
        expect(screen.queryByText(/Couldn't find/)).toBeNull();
      });

      await fireEvent.press(screen.getByText('Try again'));
      expect(await screen.findByTestId('top-artist-row')).toBeTruthy();
      expect(screen.queryByText('Something went wrong')).toBeNull();
    });
  });

  describe('Category filters', () => {
    it('switches categories and restores mixed results when the active chip is pressed again', async () => {
      await renderApp('/search/results?q=laufey');
      expect(await screen.findByTestId('top-artist-row')).toBeTruthy();

      const categories = [
        ['Songs', 'Falling Behind'],
        ['Artists', 'Laufey'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ];

      for (const [label, title] of categories) {
        const id = `filter-${label.toLowerCase()}`;
        const chip = screen.getByTestId(id);
        expect(chip).toHaveTextContent(label);
        await fireEvent.press(chip);
        await waitFor(() => {
          expect(screen.getByTestId(id)).toBeSelected();
          expect(screen.getByText(title)).toBeTruthy();
          for (const [, other] of categories) {
            if (other !== title) {
              expect(screen.queryByText(other)).toBeNull();
            }
          }
        });

        await fireEvent.press(screen.getByTestId(id));
        await waitFor(() => {
          expect(screen.getByTestId(id)).not.toBeSelected();
          expect(screen.getByTestId('top-artist-row')).toBeTruthy();
          expect(screen.getByText('From The Start')).toBeTruthy();
          expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
          expect(screen.getByText('Best Laufey songs')).toBeTruthy();
        });
      }
    });
  });
});
