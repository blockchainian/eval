// Node clamps delays above the signed 32-bit range to one millisecond.
const maxTimeout = 2 ** 31 - 1;

export function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(remaining: number) {
      if (remaining > maxTimeout) {
        timer = setTimeout(() => schedule(remaining - maxTimeout), maxTimeout);
      } else {
        timer = setTimeout(finish, Math.ceil(remaining));
      }
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule(delayMs);
  });
}
