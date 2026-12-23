import { getMockContext } from 'expo-router/testing-library';
import { timeoutManager } from '@tanstack/react-query';
import { configure, render } from '@testing-library/react-native';
import { ExpoRoot } from 'expo-router';

const APP_ROUTES_DIRECTORY = './src/app';

jest.setTimeout(15_000);
configure({ asyncUtilTimeout: 5_000 });

// Cache garbage-collection timers last minutes and must not keep Jest alive.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => setTimeout(callback, delay).unref(),
  clearTimeout: (timer) => {
    clearTimeout(timer);
  },
  setInterval: (callback, delay) => setInterval(callback, delay).unref(),
  clearInterval: (timer) => {
    clearInterval(timer);
  },
});

/**
 * Renders the real route tree at a deep link. Unlike renderRouter, this keeps
 * real timers, which real network requests need.
 */
export async function renderApp(deepLinkPath: string): Promise<void> {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';

  await render(
    <ExpoRoot
      context={getMockContext(APP_ROUTES_DIRECTORY)}
      location={deepLinkPath}
    />,
  );
}
