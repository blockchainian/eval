import { timeoutManager } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/testing-library';

process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';

// Cached queries schedule cleanup minutes ahead, which would keep Jest running.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => {
    const timeoutHandle = setTimeout(callback, delay);
    timeoutHandle.unref();
    return timeoutHandle;
  },
  clearTimeout: (timeoutHandle: NodeJS.Timeout | undefined) => {
    clearTimeout(timeoutHandle);
  },
  setInterval: (callback, delay) => setInterval(callback, delay),
  clearInterval: (intervalHandle: NodeJS.Timeout | undefined) => {
    clearInterval(intervalHandle);
  },
});

/**
 * Mounts the real route tree at a URL. Unlike `renderRouter`, it keeps real
 * timers so requests to the live mock API can finish.
 */
export function renderApp(initialUrl: string) {
  return render(
    <ExpoRoot context={getMockContext('./src/app')} location={initialUrl} />,
  );
}
