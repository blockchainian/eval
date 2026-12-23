// Timers given a longer delay than this fire immediately.
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

/** Resolves after `delayMs`, or as soon as `signal` aborts. */
export function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let remainingMs = delayMs;
    let timer: ReturnType<typeof setTimeout>;

    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };

    const startNextTimer = (): void => {
      const timerDelayMs = Math.min(remainingMs, MAX_TIMER_DELAY_MS);
      remainingMs -= timerDelayMs;
      timer = setTimeout(remainingMs > 0 ? startNextTimer : finish, timerDelayMs);
    };

    signal.addEventListener('abort', finish);
    startNextTimer();
  });
}
