import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useMockApi } from './support/mock-api-process';
import { renderApp } from './support/render-app';

describe('Cross-screen persistence', () => {
  useMockApi();

  it('keeps follow and save changes between search results and the artist profile', async () => {
    await renderApp('/search/results?q=laufey');

    await fireEvent.press(await screen.findByLabelText('Follow Laufey'));
    await fireEvent.press(await screen.findByLabelText('Save From The Start'));
    await screen.findByLabelText('Following Laufey');
    await screen.findByLabelText('Remove From The Start');

    // Change the follow state on the artist profile, then go back.
    await act(() => router.push('/search/artist/laufey'));
    await waitFor(() => expect(screen.getAllByLabelText('Following Laufey')).toHaveLength(1));
    await fireEvent.press(screen.getByLabelText('Following Laufey'));
    await screen.findByLabelText('Follow Laufey');

    await act(() => router.back());
    await screen.findByLabelText('Follow Laufey');
    expect(screen.getByLabelText('Remove From The Start')).toBeTruthy();
  });
});
