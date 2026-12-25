import { timeoutManager } from '@tanstack/react-query';
import { renderRouter } from 'expo-router/testing-library';

// Cache garbage-collection timers must not keep Jest alive after the tests end.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => {
    const timer = setTimeout(callback, delay);
    (timer as unknown as { unref?: () => void }).unref?.();
    return timer;
  },
  clearTimeout: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  setInterval: (callback, delay) => setInterval(callback, delay),
  clearInterval: (timer) => clearInterval(timer as ReturnType<typeof setInterval>),
});

/** Renders the real route tree at a deep-link path, talking to the live mock API. */
export async function renderApp(initialUrl: string) {
  const app = await renderRouter('./src/app', { initialUrl });
  // renderRouter installs fake timers, which would stall real network waits.
  jest.useRealTimers();
  return app;
}
