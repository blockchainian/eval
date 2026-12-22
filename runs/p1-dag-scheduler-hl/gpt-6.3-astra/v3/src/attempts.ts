import type { Task, TaskEvents, TaskResult } from './types.ts';

export type Notify = <Name extends keyof TaskEvents>(name: Name, event: TaskEvents[Name]) => void;

function waitForRetry(delayMs: number, runSignal: AbortSignal): Promise<void> {
  // Task listeners may stop propagation on the public signal.
  const signal = AbortSignal.any([runSignal]);
  return new Promise(resolve => {
    let remaining = Math.ceil(delayMs);
    let timer: ReturnType<typeof setTimeout>;

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule() {
      // Node clamps larger timeouts to one millisecond.
      const duration = Math.min(remaining, 2_147_483_647);
      remaining -= duration;
      timer = setTimeout(remaining > 0 ? schedule : finish, duration);
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}

export async function runAttempts(
  task: Task,
  outputs: ReadonlyMap<string, unknown>,
  signal: AbortSignal,
  notify: Notify,
  complete: (result: TaskResult) => void,
): Promise<void> {
  const taskId = task.id;
  const { maxRetries = 0, delayMs = 0 } = task.retry ?? {};
  let attempts = 0;

  while (!signal.aborted) {
    const attempt = attempts + 1;
    notify('task:start', { taskId, attempt });
    if (signal.aborted) {
      break;
    }

    attempts = attempt;
    let output: unknown;
    try {
      output = task.run({ taskId, attempt, signal, outputs });
      // Keep synchronous returns and throws in the same dispatch turn.
      if (output != null && typeof (output as PromiseLike<unknown>).then === 'function') {
        output = await output;
      }
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempts > maxRetries) {
        complete({ taskId, attempts, status: 'failed', error });
        return;
      }

      notify('task:retry', { taskId, attempt, error });
      if (!signal.aborted) {
        await waitForRetry(delayMs, signal);
      }
      continue;
    }

    complete({ taskId, attempts, status: 'succeeded', output });
    return;
  }

  complete({ taskId, attempts, status: 'cancelled' });
}
