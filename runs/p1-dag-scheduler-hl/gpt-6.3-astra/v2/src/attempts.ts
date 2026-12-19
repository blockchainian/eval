import type { Task, TaskContext, TaskEvent, TaskResult } from './types.ts';

async function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  // Node clamps larger timeouts to 1 ms. Split long delays into valid timers.
  while (delay > 0 && !signal.aborted) {
    const duration = Math.min(Math.ceil(delay), 2 ** 31 - 1);
    await new Promise<void>(resolve => {
      const timer = setTimeout(finish, duration);
      signal.addEventListener('abort', finish, { once: true });

      function finish() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
    });
    delay -= duration;
  }
}

export async function executeTask(
  task: Task,
  outputs: TaskContext['outputs'],
  signal: AbortSignal,
  emit: (event: TaskEvent) => void,
  settle: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry = { maxRetries: 0 } } = task;
  let attempts = 0;
  while (!signal.aborted) {
    attempts++;
    emit({ type: 'start', id, attempt: attempts });

    let output: unknown;
    try {
      output = await task.run({ id, attempt: attempts, outputs, signal });
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempts > retry.maxRetries) {
        settle({ id, status: 'failed', attempts, error });
        return;
      }

      emit({ type: 'retry', id, attempt: attempts, error });
      await waitForRetry(retry.delayMs ?? 0, signal);
      continue;
    }

    settle({ id, status: 'succeeded', attempts, output });
    return;
  }

  settle({ id, status: 'cancelled', attempts });
}
