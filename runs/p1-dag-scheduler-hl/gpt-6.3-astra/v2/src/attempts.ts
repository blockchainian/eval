import type { SchedulerEvent, Task, TaskResult } from './types.ts';

// Expose only reads, including the map passed to forEach callbacks.
export function dependencyOutputs(
  dependencies: string[],
  results: ReadonlyMap<string, TaskResult>,
): ReadonlyMap<string, unknown> {
  const outputs = new Map<string, unknown>();
  for (const id of dependencies) {
    const result = results.get(id);
    if (result?.status === 'succeeded') {
      outputs.set(id, result.output);
    }
  }

  const view: ReadonlyMap<string, unknown> = {
    size: outputs.size,
    get: outputs.get.bind(outputs),
    has: outputs.has.bind(outputs),
    entries: outputs.entries.bind(outputs),
    keys: outputs.keys.bind(outputs),
    values: outputs.values.bind(outputs),
    [Symbol.iterator]: outputs[Symbol.iterator].bind(outputs),
    forEach(callback, thisArg) {
      outputs.forEach((output, id) => callback.call(thisArg, output, id, view));
    },
  };
  return Object.freeze(view);
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  // Node clamps delays outside the signed 32-bit range to one millisecond.
  const deadline = performance.now() + delayMs;
  let remaining = delayMs;
  while (remaining > 0 && !signal.aborted) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, Math.min(Math.ceil(remaining), 2_147_483_647));
      signal.addEventListener('abort', finish, { once: true });

      function finish() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
    });
    remaining = deadline - performance.now();
  }
}

export async function executeTask(
  task: Task,
  outputs: ReadonlyMap<string, unknown>,
  signal: AbortSignal,
  emit: (event: SchedulerEvent) => void,
  complete: (result: TaskResult) => void,
): Promise<void> {
  const taskId = task.id;
  const { maxRetries = 0, delayMs = 0 } = task.retry ?? {};
  let attempts = 0;

  while (!signal.aborted) {
    emit({ type: 'start', taskId, attempt: attempts + 1 });
    if (signal.aborted) {
      break;
    }

    attempts++;
    let output: unknown;
    try {
      output = await task.run({ taskId, attempt: attempts, signal, outputs });
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempts > maxRetries) {
        complete({ taskId, attempts, status: 'failed', error });
        return;
      }

      emit({ type: 'retry', taskId, attempt: attempts, error });
      await waitForRetry(delayMs, signal);
      continue;
    }

    complete({ taskId, attempts, status: 'succeeded', output });
    return;
  }

  complete({ taskId, attempts, status: 'cancelled' });
}
