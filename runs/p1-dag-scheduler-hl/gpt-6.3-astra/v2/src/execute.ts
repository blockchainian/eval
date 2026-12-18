import type { Task, TaskContext, TaskEvent, TaskResult } from './types.ts';

export type Listener = (event: TaskEvent) => void;

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    const deadline = performance.now() + delay;
    let timer: ReturnType<typeof setTimeout>;

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule() {
      const remaining = deadline - performance.now();
      if (remaining <= 0 || signal.aborted) {
        finish();
        return;
      }

      // Node truncates fractional delays and overflows above a signed 32-bit integer.
      timer = setTimeout(schedule, Math.min(Math.ceil(remaining), 2 ** 31 - 1));
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}

export async function executeTask(
  task: Task,
  outputs: TaskContext['outputs'],
  signal: AbortSignal,
  emit: Listener,
  finish: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry } = task;
  let attempts = 0;

  while (!signal.aborted) {
    const attempt = ++attempts;
    emit({ type: 'start', id, attempt });

    let output: unknown;
    try {
      output = await task.run({ id, attempt, signal, outputs });
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempt > (retry?.maxRetries ?? 0)) {
        finish({ id, attempts, status: 'failed', error });
        return;
      }

      emit({ type: 'retry', id, attempt, error });
      await waitForRetry(retry?.delayMs ?? 0, signal);
      continue;
    }

    finish({ id, attempts, status: 'succeeded', output });
    return;
  }

  finish({ id, attempts, status: 'cancelled' });
}
