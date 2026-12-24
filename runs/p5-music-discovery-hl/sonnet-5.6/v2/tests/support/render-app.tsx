import { timeoutManager } from '@tanstack/react-query';
import { renderRouter } from 'expo-router/testing-library';

// React Query keeps unused results for minutes; those timers must not hold Jest open.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => {
    const timer: unknown = setTimeout(callback, delay);
    (timer as { unref?: () => void }).unref?.();
    return timer as number;
  },
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => setInterval(callback, delay) as unknown as number,
  clearInterval: (timer) => clearInterval(timer),
});

// Renders the real route tree at a URL. Real timers let real network requests settle.
export async function renderApp(initialUrl: string) {
  const app = await renderRouter('./src/app', { initialUrl });
  jest.useRealTimers();
  return app;
}
