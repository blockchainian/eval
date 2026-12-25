/** Longest delay setTimeout supports; anything larger would fire immediately. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

/** Resolves after the delay, or as soon as the signal aborts. */
export function waitUnlessAborted(delayMs: number, signal: AbortSignal): Promise<void> {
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
      const timerDelayMs = Math.min(remainingMs, MAX_TIMER_DELAY_MS);
      remainingMs -= timerDelayMs;
      timer = setTimeout(remainingMs > 0 ? scheduleNextTimer : finish, timerDelayMs);
    };

    signal.addEventListener('abort', finish);
    scheduleNextTimer();
  });
}
