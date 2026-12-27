import type { Task, TaskListener, TaskResult } from './types.ts';

class DependencyOutputs extends Map<string, unknown> {
  constructor(task: Task, results: ReadonlyMap<string, TaskResult>) {
    super();
    for (const id of task.dependencies ?? []) {
      super.set(id, results.get(id)!.output);
    }
  }

  override set(): never {
    throw new TypeError('Dependency outputs are read-only');
  }

  override delete(): never {
    throw new TypeError('Dependency outputs are read-only');
  }

  override clear(): never {
    throw new TypeError('Dependency outputs are read-only');
  }
}

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    // Node clamps larger timer intervals to one millisecond.
    const deadline = performance.now() + delayMs;
    const maxTimerMs = 2_147_483_647;
    let timer = setTimeout(checkDeadline, Math.min(delayMs, maxTimerMs));

    function finishWait(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finishWait);
      resolve();
    }

    function checkDeadline(): void {
      const remainingMs = deadline - performance.now();
      if (remainingMs <= 0) {
        finishWait();
        return;
      }
      timer = setTimeout(checkDeadline, Math.min(remainingMs, maxTimerMs));
    }

    signal.addEventListener('abort', finishWait, { once: true });
  });
}

export async function runTaskAttempts(
  task: Task,
  results: ReadonlyMap<string, TaskResult>,
  signal: AbortSignal,
  emitTaskEvent: TaskListener,
  finishTask: (taskResult: TaskResult) => void,
): Promise<void> {
  const taskId = task.id;
  const outputs = new DependencyOutputs(task, results);
  const { maxRetries = 0, delayMs = 0 } = task.retry ?? {};
  let attempts = 0;

  while (!signal.aborted) {
    const attempt = attempts + 1;
    emitTaskEvent({ type: 'start', taskId, attempt });
    if (signal.aborted) {
      break;
    }

    attempts = attempt;
    let output: unknown;
    try {
      output = await task.run({ taskId, attempt, signal, outputs });
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempts > maxRetries) {
        finishTask({ taskId, status: 'failed', attempts, error });
        return;
      }

      emitTaskEvent({ type: 'retry', taskId, attempt, error });
      if (!signal.aborted) {
        await waitForRetry(delayMs, signal);
      }
      continue;
    }

    finishTask({ taskId, status: 'succeeded', attempts, output });
    return;
  }

  finishTask({ taskId, status: 'cancelled', attempts });
}
