import {
  configure,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { timeoutManager } from '@tanstack/react-query';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/testing-library';

// Failed queries retry once after a second before the error state appears.
configure({ asyncUtilTimeout: 4000 });

// Unmounted queries keep a five-minute cache timer, which must not hold the
// Jest worker open after the suite ends.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => setTimeout(callback, delay).unref(),
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => setInterval(callback, delay).unref(),
  clearInterval: (timer) => clearInterval(timer),
});

/**
 * Renders the real route tree at a deep link. renderRouter does the same but
 * installs fake timers, which race against the real HTTP requests.
 */
export async function renderApp(initialUrl: string): Promise<void> {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  const routes = getMockContext('./src/app');

  await render(<ExpoRoot context={routes} location={initialUrl} />);
}

/** Waits for a button with this accessible name, then presses it. */
export async function pressButton(name: string): Promise<void> {
  const button = await screen.findByRole('button', { name });
  await fireEvent.press(button);
}
