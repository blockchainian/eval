import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { renderApp } from './support/render-app';
import { useMockApiServer } from './support/mock-api-server';

describe('Cross-screen persistence', () => {
  useMockApiServer();

  it('keeps Follow and Save from search results on the artist profile', async () => {
    const app = await renderApp('/search/results?q=laufey');

    await fireEvent.press(await screen.findByLabelText('Follow Laufey'));
    await screen.findByLabelText('Following Laufey');
    await fireEvent.press(
      screen.getByLabelText('Save From The Start to Library'),
    );
    await screen.findByLabelText('Remove From The Start from Library');

    await fireEvent.press(screen.getByTestId('top-artist'));

    await waitFor(() => {
      expect(app.getPathname()).toBe('/search/artist/laufey');
    });
    expect(await screen.findByText('36.2M monthly listeners')).toBeTruthy();
    expect(screen.getAllByLabelText('Following Laufey').length).toBeGreaterThan(
      0,
    );
  });
});
