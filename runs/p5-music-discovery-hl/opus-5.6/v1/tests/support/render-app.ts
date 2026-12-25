import { timeoutManager } from '@tanstack/react-query';
import { act, configure, screen, within } from '@testing-library/react-native';
import { getMockContext, renderRouter } from 'expo-router/testing-library';

const APP_DIRECTORY = './src/app';

// Loading every route here keeps a cold module cache out of the first test's time limit.
const appRoutes = getMockContext(APP_DIRECTORY);
appRoutes.keys().forEach((routePath) => appRoutes(routePath));

configure({ asyncUtilTimeout: 4000 });

// Cache expiry timers last minutes and must not keep Jest running.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => {
    const timer = setTimeout(callback, delay);
    timer.unref?.();
    return timer;
  },
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => {
    const timer = setInterval(callback, delay);
    timer.unref?.();
    return timer;
  },
  clearInterval: (timer) => clearInterval(timer),
});

/** Opens the whole app, root layout included, at the given URL. */
export async function renderApp(initialUrl: string): Promise<void> {
  await renderRouter(APP_DIRECTORY, { initialUrl });

  // `renderRouter` turns fake timers on, but real requests need real ones.
  await act(async () => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  // Real responses arrive at any time, not only inside `act`; `fireEvent` still uses it.
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
}

/** Screens lower in the stack stay mounted; the visible one renders last. */
export function getOnTopScreen(testID: string) {
  const matches = screen.getAllByTestId(testID);
  return matches[matches.length - 1];
}

export async function findOnTopScreen(testID: string) {
  await screen.findAllByTestId(testID);
  return getOnTopScreen(testID);
}

export function getTextIn(testID: string, text: string) {
  return within(getOnTopScreen(testID)).getByText(text);
}
