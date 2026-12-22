/** Timers given a longer delay than this fire immediately. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

/** Resolves once the delay has passed or the signal is aborted, whichever comes first. */
export async function waitUnlessAborted(delayMs: number, signal: AbortSignal): Promise<void> {
  let remainingMs = delayMs;

  while (remainingMs > 0 && !signal.aborted) {
    const timerDelayMs = Math.min(remainingMs, MAX_TIMER_DELAY_MS);
    await waitForTimerOrAbort(timerDelayMs, signal);
    remainingMs -= timerDelayMs;
  }
}

function waitForTimerOrAbort(timerDelayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const stopWaiting = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stopWaiting);
      resolve();
    };

    const timer = setTimeout(stopWaiting, timerDelayMs);
    signal.addEventListener('abort', stopWaiting);
  });
}
