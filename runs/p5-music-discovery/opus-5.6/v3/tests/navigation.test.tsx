import { renderRouter, screen } from 'expo-router/testing-library';
import { useMockApiServer } from './support/mock-api-server';

describe('Search tab navigation', () => {
  useMockApiServer();

  it('launches on Search Home with the Search tab active', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });

    expect(screen).toHavePathname('/search');
    expect(screen.getByRole('button', { name: /^Search, tab/ })).toBeSelected();
  });
});
