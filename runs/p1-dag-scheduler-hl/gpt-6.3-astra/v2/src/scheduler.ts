import { executeTask } from './attempts.ts';
import { prepareGraph, releaseDependents } from './graph.ts';
import type { RunOptions, RunResult, SchedulerOptions, Task, TaskEvent, TaskResult } from './types.ts';

type Listener = (event: TaskEvent) => void;

function collectOutputs(task: Task, results: ReadonlyMap<string, TaskResult>): ReadonlyMap<string, unknown> {
  const outputs = new Map<string, unknown>();
  for (const id of task.dependencies!) {
    outputs.set(id, results.get(id)!.output);
  }

  // Keep the mutable map private, including in the third argument to forEach.
  const view: ReadonlyMap<string, unknown> = {
    size: outputs.size,
    get: key => outputs.get(key),
    has: key => outputs.has(key),
    entries: () => outputs.entries(),
    keys: () => outputs.keys(),
    values: () => outputs.values(),
    [Symbol.iterator]: () => outputs.entries(),
    forEach(callback, thisArg) {
      outputs.forEach((value, key) => callback.call(thisArg, value, key, view));
    },
  };
  return Object.freeze(view);
}

function drainReadyTasks(
  ready: string[],
  concurrency: number,
  signal: AbortSignal,
  start: (id: string) => Promise<void>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let active = 0;

    function dispatch() {
      while (!signal.aborted && active < concurrency && ready.length) {
        active++;
        start(ready.pop()!).then(() => {
          active--;
          dispatch();
        }, reject);
      }

      if (active === 0) {
        resolve();
      }
    }

    dispatch();
  });
}

export class Scheduler {
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;
  private readonly listeners = new Set<Listener>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  subscribe(listener: Listener): () => void {
    const subscription: Listener = event => listener(event);
    this.listeners.add(subscription);
    return () => {
      this.listeners.delete(subscription);
    };
  }

  async run(options: RunOptions = {}): Promise<RunResult> {
    const graph = prepareGraph(this.tasks, this.options);
    const controller = new AbortController();
    const signals = [controller.signal];
    for (const signal of [this.options.signal, options.signal]) {
      if (signal) {
        signals.push(signal);
      }
    }

    const signal = AbortSignal.any(signals);
    const emit = (event: TaskEvent) => {
      for (const listener of this.listeners) {
        listener(event);
      }
    };

    const { tasks, ready, remaining, dependents } = graph;
    const { concurrency = Infinity, failureMode = 'fail-fast' } = this.options;
    const pending = new Set(tasks.keys());
    const results = new Map<string, TaskResult>();
    const completionOrder: string[] = [];

    function record(result: TaskResult) {
      const { id, status, attempts } = result;
      results.set(id, result);
      if (status === 'succeeded' || status === 'failed') {
        completionOrder.push(id);
      }
      emit({ type: 'complete', id, status, attempts });
    }

    function cancelPending() {
      for (const id of pending) {
        pending.delete(id);
        record({ id, status: 'cancelled', attempts: 0 });
      }
    }

    function skipDependents(id: string) {
      const queue = [id];
      for (const parent of queue) {
        for (const child of dependents.get(parent)!) {
          if (pending.delete(child)) {
            record({ id: child, status: 'skipped', attempts: 0 });
            queue.push(child);
          }
        }
      }
    }

    function settle(result: TaskResult) {
      record(result);
      if (result.status === 'succeeded') {
        releaseDependents(result.id, dependents, remaining, ready);
      } else if (result.status === 'failed') {
        if (failureMode === 'fail-fast') {
          controller.abort(result.error);
        } else {
          skipDependents(result.id);
        }
      }
    }

    if (signal.aborted) {
      cancelPending();
    } else {
      signal.addEventListener('abort', cancelPending, { once: true });
      try {
        await drainReadyTasks(ready, concurrency, signal, id => {
          pending.delete(id);
          const task = tasks.get(id)!;
          return executeTask(task, collectOutputs(task, results), signal, emit, settle);
        });
      } finally {
        signal.removeEventListener('abort', cancelPending);
      }
    }

    return {
      success: [...results.values()].every(result => result.status === 'succeeded'),
      results,
      completionOrder,
    };
  }
}
