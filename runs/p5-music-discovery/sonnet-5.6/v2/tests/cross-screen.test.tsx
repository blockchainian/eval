import { ActionSheetIOS } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderApp } from './support/render-app';
import { startMockApi, type MockApi } from './support/mock-api';

describe('search results and artist profile', () => {
  let api: MockApi;

  beforeAll(async () => {
    api = await startMockApi();
  });

  beforeEach(async () => {
    await api.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await api.stop();
  });

  async function openResultsThenProfile(pressOnResults: string) {
    await renderApp('/search/results?q=laufey');
    await fireEvent.press(await screen.findByLabelText(pressOnResults));

    await act(async () => {
      router.push('/search/artist/laufey');
    });

    const profile = await screen.findByTestId('artist-profile');
    await within(profile).findByText('36.2M monthly listeners');
    return within(profile);
  }

  async function goBackToResults() {
    await act(async () => {
      router.back();
    });
  }

  it('keeps follow state in sync in both directions', async () => {
    const profile = await openResultsThenProfile('Follow Laufey');

    const followingButton = await profile.findByLabelText('Following Laufey');
    await fireEvent.press(followingButton);
    await profile.findByLabelText('Follow Laufey');
    await goBackToResults();

    expect(await screen.findByLabelText('Follow Laufey')).toBeTruthy();
  });

  it('keeps saved state in sync in both directions', async () => {
    const sheet = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => {});
    const profile = await openResultsThenProfile('Save From The Start to Library');

    await waitFor(async () => {
      await fireEvent.press(profile.getByLabelText('More options for From The Start'));
      expect(sheet.mock.lastCall![0].options).toContain('Remove from Library');
    });
    const [sheetOptions, onSelect] = sheet.mock.lastCall!;
    await act(async () => {
      onSelect(sheetOptions.options.indexOf('Remove from Library'));
    });
    await goBackToResults();

    expect(await screen.findByLabelText('Save From The Start to Library')).toBeTruthy();
  });
});
