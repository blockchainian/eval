import type { RunEvent, TaskDefinition, TaskResult } from './types.ts';

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const maxTimeout = 2 ** 31 - 1;
    let remaining = Math.ceil(delayMs);
    let timer: ReturnType<typeof setTimeout>;
    schedule();
    signal.addEventListener('abort', finish, { once: true });

    function schedule() {
      const interval = Math.min(remaining, maxTimeout);
      remaining -= interval;
      timer = setTimeout(remaining > 0 ? schedule : finish, interval);
    }

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
  });
}

export async function runTask(
  task: TaskDefinition,
  results: ReadonlyMap<string, TaskResult>,
  signal: AbortSignal,
  emit: (event: RunEvent) => void,
  settle: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry } = task;
  let attempts = 0;

  while (!signal.aborted) {
    const inputs = new Map<string, unknown>();
    for (const dep of task.deps ?? []) {
      inputs.set(dep, results.get(dep)!.value);
    }

    attempts++;
    emit({ type: 'task:start', taskId: id, attempt: attempts });
    let value: unknown;
    try {
      value = await task.run({ taskId: id, attempt: attempts, results: inputs, signal });
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempts > (retry?.maxRetries ?? 0)) {
        settle({ id, status: 'failed', attempts, error });
        return;
      }

      emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
      await waitForRetry(retry?.delayMs ?? 0, signal);
      continue;
    }

    settle({ id, status: 'succeeded', attempts, value });
    return;
  }

  settle({ id, status: 'cancelled', attempts });
}
