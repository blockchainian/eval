import { fireEvent, screen } from '@testing-library/react-native';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { renderApp } from './support/render-app';

describe('App navigation', () => {
  let mockApi: MockApiServer;

  beforeAll(async () => {
    mockApi = await startMockApiServer();
  });

  beforeEach(async () => {
    await mockApi.reset();
  });

  afterAll(async () => {
    await mockApi.stop();
  });

  it('goes back to Search Home from a deep-linked artist', async () => {
    await renderApp('/search/artist/laufey');
    await screen.findByText('Popular');

    await fireEvent.press(screen.getByRole('button', { name: /back/i }));

    expect(await screen.findByText('Start browsing')).toBeOnTheScreen();
  });

  it.each(['Home', 'Your Library', 'Create'])(
    'opens the %s placeholder tab',
    async (tabTitle) => {
      await renderApp('/search');
      await screen.findByText('Start browsing');

      await fireEvent.press(screen.getByText(tabTitle));

      const tabLabelAndScreenTitle = await screen.findAllByText(tabTitle);
      expect(tabLabelAndScreenTitle).toHaveLength(2);
    },
  );
});
