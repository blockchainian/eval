import { screen } from '@testing-library/react-native';
import { setupMockApiServer } from './support/mock-api-server';
import { renderRouterApp } from './support/render-router-app';

setupMockApiServer();

describe('Music Discovery app', () => {
  it('launches on Search Home', async () => {
    await renderRouterApp('/');

    expect(await screen.findByText('What do you want to listen to?')).toBeOnTheScreen();
  });
});
