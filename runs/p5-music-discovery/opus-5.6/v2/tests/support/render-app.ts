import { timeoutManager } from '@tanstack/react-query';
import { act, configure } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

// Covers the query client's one-second retry delay.
const FAKE_TIMER_FLUSH_MS = 1_000;

configure({ asyncUtilTimeout: 15_000 });
jest.setTimeout(60_000);

// Query cache expiry timers last five minutes and would keep Jest from exiting.
timeoutManager.setTimeoutProvider<NodeJS.Timeout>({
  setTimeout: (callback, delay) => setTimeout(callback, delay).unref(),
  clearTimeout: (timeoutId) => clearTimeout(timeoutId),
  setInterval: (callback, delay) => setInterval(callback, delay).unref(),
  clearInterval: (intervalId) => clearInterval(intervalId),
});

/** Opens the real app at a deep link, with real timers so API responses arrive. */
export async function openApp(initialUrl: string) {
  const app = await renderRouter('./src/app', { initialUrl });

  // renderRouter installs fake timers; run what rendering scheduled on them and
  // switch in the same tick so that no later work lands on the fake clock.
  await act(() => {
    jest.advanceTimersByTime(FAKE_TIMER_FLUSH_MS);
    jest.useRealTimers();
  });

  // API responses and debounces arrive between test steps, so let React schedule
  // them as it does on a device. Testing Library still wraps its own events in act.
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });

  return app;
}
