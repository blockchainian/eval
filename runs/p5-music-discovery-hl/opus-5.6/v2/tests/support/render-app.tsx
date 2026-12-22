import { configure, render } from '@testing-library/react-native';
import { notifyManager, timeoutManager } from '@tanstack/react-query';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/testing-library';
import { act } from 'react';

process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';

const appRoutes = getMockContext('./src/app');

// Load every route up front so the first test does not spend its time on it.
appRoutes.keys().forEach((routePath) => appRoutes(routePath));

// A failed query is retried once after a second, so errors need a longer wait.
configure({ asyncUtilTimeout: 4000 });

// Cached queries hold five-minute cleanup timers, which must not keep Jest alive.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => setTimeout(callback, delay).unref(),
  clearTimeout: (timeoutId: NodeJS.Timeout | undefined) =>
    clearTimeout(timeoutId),
  setInterval: (callback, delay) => setInterval(callback, delay).unref(),
  clearInterval: (intervalId: NodeJS.Timeout | undefined) =>
    clearInterval(intervalId),
});

// Responses can arrive between test steps, so apply their updates inside act.
const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
notifyManager.setNotifyFunction((notify) => {
  if (actEnvironment.IS_REACT_ACT_ENVIRONMENT) {
    act(() => {
      notify();
    });
  } else {
    notify();
  }
});

/**
 * Renders the real route tree. `renderRouter` is not used because it forces
 * fake timers, which stall real network requests.
 */
export async function renderApp(initialUrl: string): Promise<void> {
  await render(<ExpoRoot context={appRoutes} location={initialUrl} />);
}
