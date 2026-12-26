/** Longest delay `setTimeout` supports; anything larger would fire immediately. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

/** Resolves after `delayMs`, or as soon as `signal` is aborted. */
export function waitForDelayOrAbort(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let timer: ReturnType<typeof setTimeout>;

    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };

    const startTimer = (remainingMs: number): void => {
      if (remainingMs <= MAX_TIMER_DELAY_MS) {
        timer = setTimeout(finish, remainingMs);
      } else {
        timer = setTimeout(() => startTimer(remainingMs - MAX_TIMER_DELAY_MS), MAX_TIMER_DELAY_MS);
      }
    };

    signal.addEventListener('abort', finish);
    startTimer(delayMs);
  });
}
