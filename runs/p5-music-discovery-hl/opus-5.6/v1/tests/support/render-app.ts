import { ActionSheetIOS } from 'react-native';
import { act, screen, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

const APP_ROUTES_DIR = './src/app';

/** Renders the real route tree at a deep link, talking to the live mock API. */
export async function renderApp(initialUrl: string) {
  const app = await renderRouter(APP_ROUTES_DIR, { initialUrl });
  // renderRouter installs fake timers, which would stall real HTTP requests.
  jest.useRealTimers();

  return app;
}

export async function findResultsList() {
  return within(await screen.findByTestId('search-results-list'));
}

export async function findArtistProfile() {
  return within(await screen.findByTestId('artist-profile-list'));
}

/** Chooses an option in the native action sheet opened by `openMenu`. */
export async function chooseMenuAction(
  openMenu: () => Promise<void>,
  actionLabel: string,
): Promise<void> {
  const showActionSheet = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => undefined);

  await openMenu();
  const [sheet, selectOption] = showActionSheet.mock.calls[0];
  showActionSheet.mockRestore();

  const actionIndex = sheet.options.indexOf(actionLabel);
  if (actionIndex === -1) {
    throw new Error(
      `"${actionLabel}" is not in the menu: ${sheet.options.join(', ')}`,
    );
  }

  await act(async () => selectOption(actionIndex));
}
