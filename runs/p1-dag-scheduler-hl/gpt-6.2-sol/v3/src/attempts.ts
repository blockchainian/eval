import type { GraphTask } from './graph.ts';
import type { LifecycleListener, TaskContext, TaskResult } from './types.ts';

const MAX_TIMER_DELAY = 2_147_483_647;

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const started = performance.now();
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function tick(): void {
      const remaining = delayMs - (performance.now() - started);
      if (remaining <= 0) {
        finish();
        return;
      }

      timer = setTimeout(tick, Math.min(MAX_TIMER_DELAY, Math.ceil(remaining)));
    }

    signal.addEventListener('abort', finish, { once: true });
    timer = setTimeout(tick, Math.min(MAX_TIMER_DELAY, Math.ceil(delayMs)));
  });
}

export async function invoke(
  task: GraphTask,
  signal: AbortSignal,
  dependencyOutputs: TaskContext['dependencyOutputs'],
  notify: LifecycleListener,
  settle: (result: TaskResult) => void,
): Promise<void> {
  let attempts = 0;
  while (!signal.aborted) {
    attempts++;
    notify({ type: 'start', taskId: task.id, attempt: attempts });

    let output: unknown;
    try {
      const value = task.run({ taskId: task.id, attempt: attempts, signal, dependencyOutputs });
      output = value;

      if (value instanceof Promise) {
        output = await value;
      } else if ((typeof value === 'object' && value !== null) || typeof value === 'function') {
        const then: unknown = Reflect.get(value, 'then');
        if (typeof then === 'function') {
          output = await {
            then(resolve: (resolved: unknown) => void, reject: (error: unknown) => void) {
              Reflect.apply(then, value, [resolve, reject]);
            },
          };
        }
      }
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempts > task.retry.maxRetries) {
        settle({ taskId: task.id, status: 'failed', attempts, error });
        return;
      }

      notify({ type: 'retry', taskId: task.id, attempt: attempts, error });
      await waitForRetry(task.retry.delayMs, signal);
      continue;
    }

    settle({ taskId: task.id, status: 'succeeded', attempts, output });
    return;
  }

  settle({ taskId: task.id, status: 'cancelled', attempts });
}
