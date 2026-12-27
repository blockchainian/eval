import { timeoutManager } from '@tanstack/react-query';
import { renderRouter } from 'expo-router/testing-library';

// Cached queries wait minutes to be collected; that must not keep Jest running.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => {
    const timeout = setTimeout(callback, delay);
    timeout.unref();
    return timeout;
  },
  clearTimeout: (timeout) => clearTimeout(timeout),
  setInterval: (callback, delay) => setInterval(callback, delay),
  clearInterval: (interval) => clearInterval(interval),
});

/** Renders the real app routes at a deep link, with live timers and network. */
export async function renderApp(initialUrl: string) {
  const app = await renderRouter('./src/app', { initialUrl });

  // renderRouter turns on fake timers; jest.config.js keeps the clock itself real.
  jest.useRealTimers();

  return app;
}
