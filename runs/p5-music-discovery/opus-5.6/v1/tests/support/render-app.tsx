import { timeoutManager } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/testing-library';

// The app keeps unused query data for minutes; those timers must not hold Jest open.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => setTimeout(callback, delay).unref(),
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => setInterval(callback, delay).unref(),
  clearInterval: (timer) => clearInterval(timer),
});

const APP_ROUTES = getMockContext('./src/app');

/** Mounts the real route tree, including tabs and stacks, at a deep-link path. */
export async function renderApp(initialPath: string): Promise<void> {
  await render(<ExpoRoot context={APP_ROUTES} location={initialPath} />);
}

export function getSearchInput() {
  return screen.getByTestId('search-input');
}
