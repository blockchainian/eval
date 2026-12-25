import { runAttempts, type Notify } from './attempts.ts';
import type { prepareGraph } from './graph.ts';
import { ReadyQueue } from './ready.ts';
import type { RunSummary, SchedulerOptions, TaskResult } from './types.ts';

function dependencyOutputs(
  dependencies: readonly string[],
  results: ReadonlyMap<string, TaskResult>,
): ReadonlyMap<string, unknown> {
  const outputs = new Map<string, unknown>();
  for (const dependency of dependencies) {
    const result = results.get(dependency)!;
    if (result.status === 'succeeded') {
      outputs.set(dependency, result.output);
    }
  }

  // Freezing a Map alone would still allow set, delete and clear.
  const view: ReadonlyMap<string, unknown> = {
    size: outputs.size,
    get: key => outputs.get(key),
    has: key => outputs.has(key),
    keys: () => outputs.keys(),
    values: () => outputs.values(),
    entries: () => outputs.entries(),
    [Symbol.iterator]: () => outputs.entries(),
    forEach(callback, receiver) {
      for (const [id, output] of outputs) {
        callback.call(receiver, output, id, view);
      }
    },
  };
  return Object.freeze(view);
}

export function execute(
  graph: ReturnType<typeof prepareGraph>,
  options: SchedulerOptions,
  runSignal: AbortSignal | undefined,
  notify: Notify,
): Promise<RunSummary> {
  const failure = new AbortController();
  const signals = [failure.signal];
  if (options.signal) {
    signals.push(options.signal);
  }
  if (runSignal) {
    signals.push(runSignal);
  }
  const signal = AbortSignal.any(signals);
  const capacity = options.concurrency ?? Infinity;
  const ready = new ReadyQueue();
  const pending = new Map<string, number>();
  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let active = 0;
  let dispatching = false;
  let successes = 0;

  for (const [taskId, dependencies] of graph.dependencies) {
    pending.set(taskId, dependencies.length);
    if (dependencies.length === 0) {
      ready.push(taskId);
    }
  }

  return new Promise(resolve => {
    function record(result: TaskResult) {
      const { taskId, status, attempts } = result;
      results.set(taskId, result);
      notify('task:complete', { taskId, status, attempts });
    }

    function cancelPending() {
      for (const taskId of pending.keys()) {
        pending.delete(taskId);
        record({ taskId, status: 'cancelled', attempts: 0 });
      }
    }

    function skipDescendants(taskId: string) {
      const blocked = [taskId];
      for (const parent of blocked) {
        for (const child of graph.dependents.get(parent)!) {
          if (signal.aborted) {
            return;
          }
          if (pending.delete(child)) {
            blocked.push(child);
            record({ taskId: child, status: 'skipped', attempts: 0 });
          }
        }
      }
    }

    function releaseDependents(taskId: string) {
      for (const child of graph.dependents.get(taskId)!) {
        const remaining = pending.get(child);
        if (remaining === undefined) {
          continue;
        }
        pending.set(child, remaining - 1);
        if (remaining === 1) {
          ready.push(child);
        }
      }
    }

    function complete(result: TaskResult) {
      active--;
      if (result.status === 'succeeded' || result.status === 'failed') {
        order.push(result.taskId);
      }
      record(result);

      if (result.status === 'succeeded') {
        successes++;
        releaseDependents(result.taskId);
      } else if (result.status === 'failed' && !signal.aborted) {
        if (options.failureMode === 'continue-on-error') {
          skipDescendants(result.taskId);
        } else {
          failure.abort();
        }
      }
      dispatch();
    }

    function dispatch() {
      // Synchronous tasks can complete inside this loop.
      if (dispatching) {
        return;
      }
      dispatching = true;
      while (!signal.aborted && active < capacity) {
        const taskId = ready.pop();
        if (taskId === undefined) {
          break;
        }

        pending.delete(taskId);
        active++;
        const outputs = dependencyOutputs(graph.dependencies.get(taskId)!, results);
        void runAttempts(graph.tasks.get(taskId)!, outputs, signal, notify, complete);
      }
      dispatching = false;

      if (active === 0 && pending.size === 0) {
        signal.removeEventListener('abort', cancelPending);
        resolve({ success: successes === graph.tasks.size, results, order });
      }
    }

    if (signal.aborted) {
      cancelPending();
    } else {
      signal.addEventListener('abort', cancelPending, { once: true });
    }
    dispatch();
  });
}
