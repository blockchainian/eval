const MAX_TIMER_DELAY = 2_147_483_647;

export async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  let remaining = Math.ceil(delayMs);

  while (remaining > 0 && !signal.aborted) {
    const delay = Math.min(remaining, MAX_TIMER_DELAY);
    await new Promise<void>(resolve => {
      const timer = setTimeout(finish, delay);
      signal.addEventListener("abort", finish, { once: true });

      function finish(): void {
        clearTimeout(timer);
        signal.removeEventListener("abort", finish);
        resolve();
      }
    });

    remaining -= delay;
  }
}
