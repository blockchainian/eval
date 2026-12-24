import { screen } from 'expo-router/testing-library';
import { useMockApi } from './support/mock-api-process';
import { renderApp } from './support/render-app';

describe('App shell', () => {
  useMockApi();

  it('launches into the search tab with the four tabs', async () => {
    const app = await renderApp('/');

    expect(app.getPathname()).toBe('/search');
    for (const tabTitle of ['Home', 'Search', 'Your Library', 'Create']) {
      expect(screen.getByText(tabTitle)).toBeTruthy();
    }
  });
});
