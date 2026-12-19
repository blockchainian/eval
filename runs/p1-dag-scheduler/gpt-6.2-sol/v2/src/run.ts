import { indexDependents } from './dependencies.ts';
import { ReadyQueue } from './ready-queue.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

const MAX_TIMER_DELAY = 2 ** 31 - 1;

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  const startedAt = performance.now();
  let remaining = delayMs;
  while (remaining > 0 && !signal.aborted) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, Math.min(Math.ceil(remaining), MAX_TIMER_DELAY));
      signal.addEventListener('abort', finish, { once: true });

      function finish(): void {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
    });
    remaining = delayMs - (performance.now() - startedAt);
  }
}

export function runTasks(
  tasks: ReadonlyMap<string, TaskDefinition>,
  concurrency: number,
  failureMode: FailureMode,
  signals: readonly (AbortSignal | undefined)[],
  emit: (event: RunEvent) => void,
): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, ...signals.filter((source) => source !== undefined)]);
  const dependents = indexDependents(tasks.values());
  const pending = new Map<string, number>();
  const ready = new ReadyQueue();
  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let running = 0;
  let succeeded = true;

  for (const { id, deps = [] } of tasks.values()) {
    pending.set(id, deps.length);
    if (deps.length === 0) {
      ready.add(id);
    }
  }

  return new Promise<RunSummary>((resolve) => {
    function dispatch(): void {
      while (!signal.aborted && running < concurrency) {
        const id = ready.take();
        if (id === undefined) {
          break;
        }

        pending.delete(id);
        running++;
        void execute(tasks.get(id)!);
      }

      if (signal.aborted) {
        for (const id of pending.keys()) {
          pending.delete(id);
          complete({ id, status: 'cancelled', attempts: 0 });
        }
      }

      if (results.size === tasks.size) {
        signal.removeEventListener('abort', onAbort);
        resolve({ succeeded, results, order });
      }
    }

    function onAbort(): void {
      // Finish delivering the current event before emitting cancellations.
      queueMicrotask(dispatch);
    }

    function complete(result: TaskResult): void {
      const { id, status, attempts } = result;
      results.set(id, result);
      succeeded &&= status === 'succeeded';
      if (status === 'succeeded' || status === 'failed') {
        order.push(id);
      }
      if (status === 'failed' && failureMode === 'fail-fast') {
        controller.abort(result.error);
      }

      emit({ type: 'task:complete', taskId: id, status, attempts });
    }

    function skipDependents(id: string): void {
      const skipped = [id];
      for (const parent of skipped) {
        for (const child of dependents.get(parent) ?? []) {
          if (pending.delete(child)) {
            skipped.push(child);
            complete({ id: child, status: 'skipped', attempts: 0 });
          }
        }
      }
    }

    function settle(result: TaskResult): void {
      running--;
      complete(result);

      if (result.status === 'succeeded' && !signal.aborted) {
        for (const child of dependents.get(result.id) ?? []) {
          const count = pending.get(child);
          if (count !== undefined) {
            pending.set(child, count - 1);
            if (count === 1) {
              ready.add(child);
            }
          }
        }
      } else if (result.status === 'failed' && !signal.aborted) {
        skipDependents(result.id);
      }

      dispatch();
    }

    async function execute(task: TaskDefinition): Promise<void> {
      const { id, deps = [], retry } = task;
      let attempts = 0;
      while (!signal.aborted) {
        const values = new Map(deps.map((dependency) => [dependency, results.get(dependency)!.value]));
        const attempt = ++attempts;
        emit({ type: 'task:start', taskId: id, attempt });

        let execution: unknown;
        try {
          execution = task.run({ taskId: id, attempt, signal, results: values });
        } catch (error) {
          execution = Promise.reject(error);
        }

        let value: unknown;
        try {
          value = await execution;
        } catch (error) {
          if (signal.aborted) {
            break;
          }
          if (attempt > (retry?.maxRetries ?? 0)) {
            settle({ id, status: 'failed', attempts, error });
            return;
          }

          emit({ type: 'task:retry', taskId: id, attempt, error });
          await waitForRetry(retry?.delayMs ?? 0, signal);
          continue;
        }

        settle({ id, status: 'succeeded', attempts, value });
        return;
      }

      settle({ id, status: 'cancelled', attempts });
    }

    signal.addEventListener('abort', onAbort, { once: true });
    dispatch();
  });
}
