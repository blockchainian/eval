const MAX_TIMER_DELAY = 2 ** 31 - 1;

export async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  let remaining = delayMs;
  while (remaining > 0 && !signal.aborted) {
    const started = performance.now();
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, Math.min(MAX_TIMER_DELAY, Math.ceil(remaining)));
      signal.addEventListener('abort', finish, { once: true });

      function finish() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
    });
    remaining -= performance.now() - started;
  }
}
