/** setTimeout fires immediately for delays above this limit. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

/** Resolves after `delayMs`, or as soon as `signal` aborts. */
export function waitForDelayOrAbort(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let remainingMs = delayMs;
    let timer: ReturnType<typeof setTimeout>;

    const stopWaiting = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stopWaiting);
      resolve();
    };

    // Split delays that exceed the timer limit into consecutive timers.
    const scheduleNextTimer = (): void => {
      const timerDelayMs = Math.min(remainingMs, MAX_TIMER_DELAY_MS);
      remainingMs -= timerDelayMs;
      timer = setTimeout(remainingMs > 0 ? scheduleNextTimer : stopWaiting, timerDelayMs);
    };

    signal.addEventListener('abort', stopWaiting);
    scheduleNextTimer();
  });
}
