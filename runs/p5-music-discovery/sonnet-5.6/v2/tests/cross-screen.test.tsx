import { fireEvent, screen } from '@testing-library/react-native';
import { useMockApiServer } from './support/mock-api';
import { renderApp } from './support/render-app';

const WAIT_OPTIONS = { timeout: 4000 };

describe('Cross-screen persistence', () => {
  useMockApiServer();

  it('carries Follow and Save from search results to the artist profile', async () => {
    await renderApp('/search/results?q=laufey');
    const followButton = await screen.findByLabelText(
      'Follow Laufey',
      {},
      WAIT_OPTIONS,
    );

    await fireEvent.press(followButton);
    await fireEvent.press(
      screen.getByLabelText('Save From The Start to Library'),
    );
    await screen.findByLabelText('Following Laufey', {}, WAIT_OPTIONS);
    await screen.findByLabelText(
      'Remove From The Start from Library',
      {},
      WAIT_OPTIONS,
    );
    await fireEvent.press(screen.getByTestId('top-artist-row'));
    const trackOverflowButton = await screen.findByLabelText(
      'More options for From The Start',
      {},
      WAIT_OPTIONS,
    );

    expect(screen.getByLabelText('Following Laufey')).toBeTruthy();
    expect(trackOverflowButton).toHaveAccessibilityValue({
      text: 'Saved to Library',
    });
  });
});
