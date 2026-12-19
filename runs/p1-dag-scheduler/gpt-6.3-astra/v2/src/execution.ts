import type { RunEvent, TaskDefinition, TaskResult } from './types.ts';

export async function executeTask(
  task: TaskDefinition,
  signal: AbortSignal,
  results: ReadonlyMap<string, TaskResult>,
  emit: (event: RunEvent) => void,
  settle: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry } = task;
  const inputs = new Map<string, unknown>();
  for (const dep of task.deps ?? []) {
    inputs.set(dep, results.get(dep)!.value);
  }

  let attempts = 0;
  while (!signal.aborted) {
    attempts++;
    emit({ type: 'task:start', taskId: id, attempt: attempts });

    let value: unknown;
    try {
      value = await task.run({ taskId: id, attempt: attempts, signal, results: inputs });
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (!retry || attempts > retry.maxRetries) {
        settle({ id, status: 'failed', attempts, error });
        return;
      }

      emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
      await waitForRetry(retry.delayMs ?? 0, signal);
      continue;
    }

    settle({ id, status: 'succeeded', attempts, value });
    return;
  }

  settle({ id, status: 'cancelled', attempts });
}

// Node clamps timer delays above the signed 32-bit limit to one millisecond.
async function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  let remaining = Math.ceil(delay);
  do {
    if (signal.aborted) {
      return;
    }

    const duration = Math.min(remaining, 2_147_483_647);
    await new Promise<void>(resolve => {
      const timer = setTimeout(finish, duration);
      function finish() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }

      signal.addEventListener('abort', finish, { once: true });
    });
    remaining -= duration;
  } while (remaining > 0);
}
