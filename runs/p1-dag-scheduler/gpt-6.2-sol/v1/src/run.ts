import { indexDependencies } from './graph.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

const MAX_TIMEOUT_MS = 2_147_483_647;

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return;
  }

  // Use a private signal so task listeners cannot interrupt retry cleanup.
  const timerSignal = AbortSignal.any([signal]);
  const deadline = performance.now() + delayMs;

  await new Promise<void>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function finish(): void {
      clearTimeout(timer);
      timerSignal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(): void {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        finish();
        return;
      }

      timer = setTimeout(schedule, Math.min(Math.ceil(remaining), MAX_TIMEOUT_MS));
    }

    timerSignal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}

async function executeTask(
  task: TaskDefinition,
  signal: AbortSignal,
  results: ReadonlyMap<string, unknown>,
  emit: (event: RunEvent) => void,
  settle: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry } = task;
  let attempts = 0;

  while (!signal.aborted) {
    attempts += 1;
    emit({ type: 'task:start', taskId: id, attempt: attempts });

    let value: unknown;
    try {
      value = await task.run({ taskId: id, attempt: attempts, signal, results });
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

export function executeRun(
  tasks: ReadonlyMap<string, TaskDefinition>,
  concurrency: number,
  failureMode: FailureMode,
  externalSignals: readonly AbortSignal[],
  emit: (event: RunEvent) => void,
): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([...externalSignals, controller.signal]);
  const pending = new Set(tasks.keys());
  const { ready, inDegrees, dependents } = indexDependencies(tasks.values());
  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let active = 0;
  let finished = false;
  let dispatchScheduled = false;

  return new Promise<RunSummary>((resolve, reject) => {
    function complete(result: TaskResult): void {
      const { id, status, attempts } = result;
      results.set(id, result);
      if (status === 'succeeded' || status === 'failed') {
        order.push(id);
      }

      emit({ type: 'task:complete', taskId: id, status, attempts });
    }

    function skipDependents(id: string): void {
      const queue = [...(dependents.get(id) ?? [])];
      for (const downstream of queue) {
        if (signal.aborted) {
          break;
        }
        if (!pending.delete(downstream)) {
          continue;
        }

        complete({ id: downstream, status: 'skipped', attempts: 0 });
        for (const next of dependents.get(downstream) ?? []) {
          queue.push(next);
        }
      }
    }

    function settle(result: TaskResult): void {
      active -= 1;
      if (finished) {
        return;
      }

      if (result.status === 'failed' && failureMode === 'fail-fast') {
        controller.abort(result.error);
      }

      complete(result);
      if (result.status === 'failed' && failureMode === 'continue-on-error') {
        skipDependents(result.id);
      } else if (result.status === 'succeeded' && !signal.aborted) {
        for (const downstream of dependents.get(result.id) ?? []) {
          const count = inDegrees.get(downstream)! - 1;
          inDegrees.set(downstream, count);
          if (count === 0 && pending.has(downstream)) {
            ready.add(downstream);
          }
        }
      }

      requestDispatch();
    }

    function dispatch(): void {
      if (finished) {
        return;
      }

      while (!signal.aborted && active < concurrency && ready.size > 0) {
        const id = ready.take()!;
        pending.delete(id);
        const task = tasks.get(id)!;
        const inputs = new Map<string, unknown>();
        for (const dep of task.deps ?? []) {
          inputs.set(dep, results.get(dep)!.value);
        }

        active += 1;
        void executeTask(task, signal, inputs, emit, settle).catch(fail);
      }

      if (signal.aborted) {
        for (const id of pending) {
          pending.delete(id);
          complete({ id, status: 'cancelled', attempts: 0 });
        }
      }

      if (results.size === tasks.size) {
        finished = true;
        signal.removeEventListener('abort', requestDispatch);
        const succeeded = [...results.values()].every(({ status }) => status === 'succeeded');
        resolve({ succeeded, results, order });
      }
    }

    function fail(error: unknown): void {
      finished = true;
      signal.removeEventListener('abort', requestDispatch);
      controller.abort(error);
      reject(error);
    }

    function requestDispatch(): void {
      if (dispatchScheduled || finished) {
        return;
      }

      // A synchronous failure or an abort can occur inside dispatch.
      dispatchScheduled = true;
      void Promise.resolve().then(() => {
        dispatchScheduled = false;
        dispatch();
      }).catch(fail);
    }

    signal.addEventListener('abort', requestDispatch, { once: true });
    try {
      dispatch();
    } catch (error) {
      fail(error);
    }
  });
}
