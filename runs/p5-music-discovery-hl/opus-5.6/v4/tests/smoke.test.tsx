import { screen } from '@testing-library/react-native';
import { setUpMockApi } from './support/mock-api';
import { renderApp } from './support/render-app';

describe('App launch', () => {
  setUpMockApi();

  it('opens on Search with live discover data', async () => {
    await renderApp('/');

    expect(await screen.findByText('What do you want to listen to?')).toBeOnTheScreen();
    expect(screen).toHavePathname('/search');
  });
});
