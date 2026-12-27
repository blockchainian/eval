import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

describe('Search home', () => {
  let mockApi: MockApiServer;

  beforeAll(async () => {
    mockApi = await startMockApiServer();
  });

  beforeEach(() => mockApi.reset());

  afterEach(() => jest.restoreAllMocks());

  afterAll(() => mockApi.stop());

  it('renders the live discover content', async () => {
    await renderApp('/search');

    expect(await screen.findByText('What do you want to listen to?')).toBeTruthy();
    expect(screen.getByLabelText("Alex's avatar")).toBeTruthy();
    expect(screen.getByText('Audiobooks')).toBeTruthy();
    expect(screen.getByText('#sad girl')).toBeTruthy();
    expect(screen.getByText('2025 in Podcasts')).toBeTruthy();
  });

  it.each([
    {
      target: 'the search bar',
      label: 'What do you want to listen to?',
      expectedParams: {},
    },
    {
      target: 'a browse tile',
      label: 'Podcasts',
      expectedParams: { q: 'podcasts' },
    },
    {
      target: 'a discover card',
      label: '#avoidant',
      expectedParams: { q: 'falling behind' },
    },
  ])('opens search results from $target', async ({ label, expectedParams }) => {
    const app = await renderApp('/search');

    const searchLink = await screen.findByRole('button', { name: label });
    await fireEvent.press(searchLink);

    expect(app.getPathname()).toBe('/search/results');
    expect(app.getSearchParams()).toEqual(expectedParams);
  });

  it('shows an alert from the camera button', async () => {
    const showAlert = jest.spyOn(Alert, 'alert').mockImplementation();
    await renderApp('/search');

    const cameraButton = await screen.findByRole('button', {
      name: 'Scan with camera',
    });
    await fireEvent.press(cameraButton);

    expect(showAlert).toHaveBeenCalledTimes(1);
  });

  it('recovers from an unreachable API on retry', async () => {
    process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';

    try {
      await renderApp('/search');

      const retryButton = await screen.findByRole(
        'button',
        { name: 'Try again' },
        { timeout: 3000 },
      );

      process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
      await fireEvent.press(retryButton);

      expect(await screen.findByText('Start browsing')).toBeTruthy();
    } finally {
      process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
    }
  });
});
