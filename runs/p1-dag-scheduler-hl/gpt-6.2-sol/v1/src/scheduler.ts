import { prepareGraph, type GraphTask, type TaskGraph } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import type {
  LifecycleEvent,
  LifecycleListener,
  RunSummary,
  Scheduler,
  SchedulerOptions,
  TaskDefinition,
  TaskOutcome,
} from './types.ts';

export function createScheduler(
  tasks: readonly TaskDefinition[],
  options: SchedulerOptions = {},
): Scheduler {
  const subscriptions = new Set<{ listener: LifecycleListener }>();

  function notify(event: LifecycleEvent): void {
    Object.freeze(event);
    for (const subscription of [...subscriptions]) {
      if (subscriptions.has(subscription)) {
        try {
          const { listener } = subscription;
          listener(event);
        } catch {
          // A listener cannot change task outcomes or interrupt delivery.
        }
      }
    }
  }

  return {
    validate() {
      prepareGraph(tasks, options);
    },
    topologicalOrder() {
      return prepareGraph(tasks, options).order;
    },
    async run({ signal } = {}) {
      const graph = prepareGraph(tasks, options);
      return executeGraph(graph, [options.signal, signal], notify);
    },
    subscribe(listener) {
      const subscription = { listener };
      subscriptions.add(subscription);
      return () => {
        subscriptions.delete(subscription);
      };
    },
  };
}

interface Execution {
  task: GraphTask;
  attempts: number;
  dependencyOutputs: ReadonlyMap<string, unknown>;
}

function executeGraph(
  graph: TaskGraph,
  externalSignals: (AbortSignal | undefined)[],
  notify: LifecycleListener,
): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([
    controller.signal,
    ...externalSignals.filter(externalSignal => externalSignal !== undefined),
  ]);
  const taskSignal = AbortSignal.any([signal]);
  const ready = new ReadyQueue();
  const remaining = new Map<string, number>();
  const active = new Set<string>();
  const results = new Map<string, TaskOutcome>();
  const order: string[] = [];
  let successes = 0;
  let dispatching = false;
  let cancelledWaitingTasks = false;
  let finishRun!: (summary: RunSummary) => void;
  const completion = new Promise<RunSummary>(resolve => {
    finishRun = resolve;
  });

  for (const task of graph.tasks.values()) {
    remaining.set(task.id, task.dependencies.length);
    if (task.dependencies.length === 0) {
      ready.add(task.id);
    }
  }

  function complete(outcome: TaskOutcome): void {
    results.set(outcome.id, outcome);
    active.delete(outcome.id);
    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      order.push(outcome.id);
    }
    if (outcome.status === 'succeeded') {
      successes++;
    }
    if (outcome.status === 'failed' && graph.failureMode === 'fail-fast') {
      controller.abort(outcome.error);
    }
    notify({ type: 'task:complete', taskId: outcome.id, status: outcome.status, attempts: outcome.attempts });
  }

  function skipDependents(task: GraphTask): void {
    const pending = [...task.dependents];
    while (pending.length > 0 && !signal.aborted) {
      const id = pending.pop()!;
      if (results.has(id)) {
        continue;
      }

      complete({ id, status: 'skipped', attempts: 0 });
      for (const dependentId of graph.tasks.get(id)!.dependents) {
        pending.push(dependentId);
      }
    }
  }

  function succeed(execution: Execution, output: unknown): void {
    const { task, attempts } = execution;
    complete({ id: task.id, status: 'succeeded', attempts, output });
    if (!signal.aborted) {
      for (const dependentId of task.dependents) {
        const count = remaining.get(dependentId)! - 1;
        remaining.set(dependentId, count);
        if (count === 0) {
          ready.add(dependentId);
        }
      }
    }
    dispatch();
  }

  function cancel(execution: Execution): void {
    complete({ id: execution.task.id, status: 'cancelled', attempts: execution.attempts });
    dispatch();
  }

  function reject(execution: Execution, error: unknown): void {
    const { task, attempts } = execution;
    if (signal.aborted) {
      cancel(execution);
      return;
    }
    if (attempts <= task.retries) {
      notify({ type: 'task:retry', taskId: task.id, attempt: attempts, error });
      void waitForRetry(task.delayMs, signal).then(() => {
        if (signal.aborted) {
          cancel(execution);
        } else {
          invoke(execution);
        }
      });
      return;
    }

    complete({ id: task.id, status: 'failed', attempts, error });
    if (graph.failureMode === 'continue-on-error') {
      skipDependents(task);
    }
    dispatch();
  }

  function invoke(execution: Execution): void {
    const { task, dependencyOutputs } = execution;
    const attempt = ++execution.attempts;
    notify({ type: 'task:start', taskId: task.id, attempt });

    let output: unknown;
    try {
      output = task.definition.run({ id: task.id, attempt, signal: taskSignal, dependencyOutputs });
      const pending = getPendingOutput(output);
      if (pending) {
        void pending.then(value => succeed(execution, value), error => reject(execution, error));
        return;
      }
    } catch (error) {
      reject(execution, error);
      return;
    }

    succeed(execution, output);
  }

  function dispatch(): void {
    if (dispatching) {
      return;
    }
    dispatching = true;
    try {
      while (!signal.aborted && active.size < graph.concurrency) {
        const id = ready.take();
        if (id === undefined) {
          break;
        }
        const task = graph.tasks.get(id)!;
        const outputs = new Map<string, unknown>();
        for (const dependencyId of task.dependencies) {
          const dependency = results.get(dependencyId)!;
          if (dependency.status === 'succeeded') {
            outputs.set(dependencyId, dependency.output);
          }
        }
        active.add(id);
        invoke({ task, attempts: 0, dependencyOutputs: readonlyOutputs(outputs) });
      }
      if (signal.aborted && !cancelledWaitingTasks) {
        cancelledWaitingTasks = true;
        for (const id of graph.tasks.keys()) {
          if (!active.has(id) && !results.has(id)) {
            complete({ id, status: 'cancelled', attempts: 0 });
          }
        }
      }
      if (results.size === graph.tasks.size) {
        signal.removeEventListener('abort', onAbort);
        finishRun({ success: successes === results.size, results, order });
      }
    } finally {
      dispatching = false;
    }
  }

  function onAbort(): void {
    // Let the current settlement and its notification finish before dispatching again.
    queueMicrotask(dispatch);
  }

  signal.addEventListener('abort', onAbort, { once: true });
  dispatch();
  return completion;
}

function getPendingOutput(output: unknown): Promise<unknown> | undefined {
  if ((typeof output !== 'object' || output === null) && typeof output !== 'function') {
    return undefined;
  }
  const { then } = output as Partial<PromiseLike<unknown>>;
  if (typeof then !== 'function') {
    return undefined;
  }
  if (output instanceof Promise && then === Promise.prototype.then && output.constructor === Promise) {
    return output;
  }
  return new Promise((resolve, reject) => {
    queueMicrotask(() => {
      try {
        Reflect.apply(then, output, [resolve, reject]);
      } catch (error) {
        reject(error);
      }
    });
  });
}

function readonlyOutputs(outputs: Map<string, unknown>): ReadonlyMap<string, unknown> {
  const view: ReadonlyMap<string, unknown> = {
    get size() {
      return outputs.size;
    },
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

const MAX_TIMEOUT_MS = 2_147_483_647;

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return Promise.resolve();
  }
  return new Promise(resolve => {
    const startedAt = performance.now();
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(): void {
      const remainingMs = delayMs - (performance.now() - startedAt);
      if (remainingMs <= 0) {
        finish();
      } else {
        timer = setTimeout(schedule, Math.min(Math.ceil(remainingMs), MAX_TIMEOUT_MS));
      }
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}
