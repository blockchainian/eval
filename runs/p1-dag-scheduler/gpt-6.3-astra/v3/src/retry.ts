// Node clamps larger delays to one millisecond.
const maxTimerDelay = 2 ** 31 - 1;

export function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(remaining: number): void {
      if (remaining > maxTimerDelay) {
        timer = setTimeout(() => schedule(remaining - maxTimerDelay), maxTimerDelay);
      } else {
        timer = setTimeout(finish, Math.ceil(remaining));
      }
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule(delayMs);
  });
}
