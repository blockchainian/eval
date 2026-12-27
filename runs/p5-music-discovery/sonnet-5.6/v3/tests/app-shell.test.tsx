import { screen } from 'expo-router/testing-library';
import { renderApp } from './support/render-app';
import { useMockApiServer } from './support/mock-api-server';

describe('App shell', () => {
  useMockApiServer();

  it('opens on Search inside the four-tab bar', async () => {
    const app = await renderApp('/');

    expect(app.getPathname()).toBe('/search');
    for (const tabTitle of ['Home', 'Your Library', 'Create']) {
      expect(screen.getAllByText(tabTitle).length).toBeGreaterThan(0);
    }
  });
});
