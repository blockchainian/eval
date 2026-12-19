const MAX_TIMEOUT_MS = 2_147_483_647;

export function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const started = performance.now();
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function checkTime(): void {
      const remaining = delayMs - (performance.now() - started);
      if (remaining <= 0) {
        finish();
      } else {
        timer = setTimeout(checkTime, Math.min(Math.ceil(remaining), MAX_TIMEOUT_MS));
      }
    }

    signal.addEventListener('abort', finish, { once: true });
    timer = setTimeout(checkTime, Math.min(Math.ceil(delayMs), MAX_TIMEOUT_MS));
  });
}
