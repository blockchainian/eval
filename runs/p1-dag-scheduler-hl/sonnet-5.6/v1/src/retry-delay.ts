// Larger values overflow the timer and fire almost immediately.
const MAX_TIMER_MS = 2_147_483_647;

// Calls onElapsed after delayMs and returns a function that cancels the wait.
export function startRetryDelay(delayMs: number, onElapsed: () => void): () => void {
  let remainingMs = delayMs;
  let timer: ReturnType<typeof setTimeout>;

  const scheduleNextChunk = () => {
    const chunkMs = Math.min(remainingMs, MAX_TIMER_MS);
    timer = setTimeout(() => {
      remainingMs -= chunkMs;
      if (remainingMs > 0) {
        scheduleNextChunk();
      } else {
        onElapsed();
      }
    }, chunkMs);
  };

  scheduleNextChunk();
  return () => clearTimeout(timer);
}
