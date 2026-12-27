import { timeoutManager } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/testing-library';

// The app keeps unused queries cached for minutes; those timers must not hold Jest open.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs).unref(),
  clearTimeout: (timeoutId) => clearTimeout(timeoutId),
  setInterval: (callback, delayMs) => setInterval(callback, delayMs).unref(),
  clearInterval: (intervalId) => clearInterval(intervalId),
});

/**
 * Renders every route in src/app at a URL.
 * Unlike `renderRouter`, it keeps real timers, which real network requests need.
 */
export async function renderRouterApp(initialUrl: string): Promise<void> {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';

  await render(<ExpoRoot context={getMockContext('src/app')} location={initialUrl} />);
}
