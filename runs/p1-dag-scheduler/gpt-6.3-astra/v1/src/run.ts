import { createReadyQueue } from './dependencies.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    let timer: ReturnType<typeof setTimeout>;

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    // Node clamps delays above the signed 32-bit limit to one millisecond.
    function schedule(remaining: number) {
      const chunk = Math.min(remaining, 2_147_483_647);
      timer = setTimeout(() => {
        if (remaining > chunk) {
          schedule(remaining - chunk);
        } else {
          finish();
        }
      }, chunk);
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule(Math.ceil(delayMs));
  });
}

export function runGraph(
  tasks: ReadonlyMap<string, TaskDefinition>,
  concurrency: number,
  failureMode: FailureMode,
  externalSignals: AbortSignal[],
  emit: (event: RunEvent) => void,
): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, ...externalSignals]);
  const ready = createReadyQueue([...tasks.values()]);
  const pending = new Set(tasks.keys());
  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let active = 0;

  function complete(result: TaskResult) {
    const { id, status, attempts } = result;
    results.set(id, result);
    if (status === 'succeeded' || status === 'failed') {
      order.push(id);
    }
    emit({ type: 'task:complete', taskId: id, status, attempts });
  }

  function skipDependents(failedId: string) {
    const blocked = [failedId];
    for (const parent of blocked) {
      for (const id of ready.dependents.get(parent) ?? []) {
        if (signal.aborted) {
          return;
        }
        if (pending.delete(id)) {
          blocked.push(id);
          complete({ id, status: 'skipped', attempts: 0 });
        }
      }
    }
  }

  async function execute(task: TaskDefinition) {
    const { id, retry } = task;
    const dependencies = new Map<string, unknown>();
    for (const dep of task.deps ?? []) {
      dependencies.set(dep, results.get(dep)!.value);
    }

    let attempts = 0;
    while (!signal.aborted) {
      const attempt = attempts + 1;
      emit({ type: 'task:start', taskId: id, attempt });
      if (signal.aborted) {
        break;
      }

      attempts = attempt;
      let value: unknown;
      try {
        value = task.run({ taskId: id, attempt, signal, results: dependencies });
        // Awaiting plain values would let a later synchronous throw settle first.
        if (typeof (value as PromiseLike<unknown> | null)?.then === 'function') {
          value = await value;
        }
      } catch (error) {
        if (signal.aborted) {
          break;
        }
        if (retry && attempt <= retry.maxRetries) {
          emit({ type: 'task:retry', taskId: id, attempt, error });
          if (!signal.aborted) {
            await waitForRetry(retry.delayMs ?? 0, signal);
          }
          continue;
        }

        if (failureMode === 'fail-fast') {
          controller.abort();
        }
        complete({ id, status: 'failed', attempts, error });
        if (failureMode === 'continue-on-error') {
          skipDependents(id);
        }
        return;
      }

      complete({ id, status: 'succeeded', attempts, value });
      ready.release(id);
      return;
    }

    complete({ id, status: 'cancelled', attempts });
  }

  return new Promise((resolve, reject) => {
    function dispatch() {
      while (!signal.aborted && active < concurrency) {
        const id = ready.take();
        if (id === undefined) {
          break;
        }
        pending.delete(id);
        active++;
        execute(tasks.get(id)!).then(() => {
          active--;
          dispatch();
        }, reject);
      }

      if (signal.aborted) {
        for (const id of pending) {
          pending.delete(id);
          complete({ id, status: 'cancelled', attempts: 0 });
        }
      }

      if (active === 0) {
        signal.removeEventListener('abort', onAbort);
        const succeeded = [...results.values()].every(result => result.status === 'succeeded');
        resolve({ succeeded, results, order });
      }
    }

    function onAbort() {
      // Let the current event finish before delivering cancellation events.
      queueMicrotask(dispatch);
    }

    signal.addEventListener('abort', onAbort, { once: true });
    dispatch();
  });
}
