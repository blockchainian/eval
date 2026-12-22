/** Longest delay setTimeout supports; anything larger would fire immediately. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Resolves once the delay has elapsed or the signal is aborted, whichever comes first. */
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

    const scheduleNextTimer = (): void => {
      const timerMs = Math.min(remainingMs, MAX_TIMER_MS);
      remainingMs -= timerMs;
      timer = setTimeout(remainingMs > 0 ? scheduleNextTimer : finish, timerMs);
    };

    signal.addEventListener('abort', finish);
    scheduleNextTimer();
  });
}
