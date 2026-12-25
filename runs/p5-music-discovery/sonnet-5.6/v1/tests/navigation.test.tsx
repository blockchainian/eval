import { screen } from '@testing-library/react-native';
import { renderApp } from './support/render-app';
import { startMockApi, type MockApi } from './support/mock-api';

describe('app navigation', () => {
  let api: MockApi;

  beforeAll(async () => {
    api = await startMockApi();
  });

  afterAll(async () => {
    await api.stop();
  });

  it('keeps the four-item tab bar on the Search tab', async () => {
    await renderApp('/search');

    for (const tabTitle of ['Home', 'Your Library', 'Create']) {
      expect(await screen.findByText(tabTitle)).toBeTruthy();
    }
    expect(screen.getAllByText('Search').length).toBeGreaterThan(0);
  });
});
