import type { Listener, Task, TaskResult } from './types.ts';

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const deadline = performance.now() + ms;
    let timer: ReturnType<typeof setTimeout>;

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule() {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        finish();
        return;
      }

      // Node 的定时器只接受有符号 32 位整数。
      timer = setTimeout(schedule, Math.min(Math.ceil(remaining), 2_147_483_647));
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}

export async function invoke(
  task: Task,
  outputs: ReadonlyMap<string, unknown>,
  signal: AbortSignal,
  emit: Listener,
  settle: (result: TaskResult) => void,
): Promise<void> {
  const { id: taskId, retry } = task;
  const { maxRetries = 0, delayMs = 0 } = retry ?? {};
  let attempts = 0;

  while (!signal.aborted) {
    const attempt = ++attempts;
    emit({ type: 'start', taskId, attempt });

    let output: unknown;
    try {
      output = task.run({ taskId, attempt, signal, outputs });
      if (typeof (output as PromiseLike<unknown> | null)?.then === 'function') {
        output = await output;
      }
    } catch (error) {
      if (signal.aborted) {
        break;
      }
      if (attempt > maxRetries) {
        settle({ taskId, status: 'failed', attempts, error });
        return;
      }

      emit({ type: 'retry', taskId, attempt, error });
      if (delayMs > 0 && !signal.aborted) {
        await wait(delayMs, signal);
      } else {
        await Promise.resolve();
      }
      continue;
    }

    settle({ taskId, status: 'succeeded', attempts, output });
    return;
  }

  settle({ taskId, status: 'cancelled', attempts });
}
