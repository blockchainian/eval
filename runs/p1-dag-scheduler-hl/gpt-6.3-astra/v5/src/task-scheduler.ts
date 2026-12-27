import { buildTaskGraph, createTaskQueue, type TaskGraph } from './task-graph.ts';
import type {
  RunOptions, RunResult, SchedulerOptions, Task, TaskContext, TaskEvent, TaskResult,
} from './types.ts';

type TaskListener = (event: TaskEvent) => void;

export class TaskScheduler {
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;
  private readonly subscriptions = new Set<{ listener: TaskListener }>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): void {
    buildTaskGraph(this.tasks, this.options);
  }

  topologicalOrder(): string[] {
    return buildTaskGraph(this.tasks, this.options).order;
  }

  async run(options: RunOptions = {}): Promise<RunResult> {
    const graph = buildTaskGraph(this.tasks, this.options);
    return executeGraph(graph, this.options, options.signal, this.notify);
  }

  subscribe(listener: TaskListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  private readonly notify = (event: TaskEvent): void => {
    Object.freeze(event);
    for (const { listener } of [...this.subscriptions]) {
      try {
        listener(event);
      } catch {
        // Observers cannot change the outcome of a task.
      }
    }
  };
}

function executeGraph(
  graph: TaskGraph,
  options: SchedulerOptions,
  runSignal: AbortSignal | undefined,
  notify: TaskListener,
): Promise<RunResult> {
  const { tasksById, dependentsById } = graph;
  const concurrency = options.concurrency ?? Infinity;
  const failFast = options.failureMode !== 'continue-on-error';
  const failure = new AbortController();
  const signals = [failure.signal, options.signal, runSignal];
  const signal = AbortSignal.any(signals.filter((s): s is AbortSignal => s !== undefined));

  const results = new Map<string, TaskResult>();
  const completionOrder: string[] = [];
  const pendingIds = new Set(tasksById.keys());
  const queue = createTaskQueue(graph);
  let activeCount = 0;
  let success = true;

  return new Promise(resolve => {
    if (signal.aborted) {
      cancelPendingTasks();
    } else {
      signal.addEventListener('abort', cancelPendingTasks, { once: true });
    }
    dispatchTasks();

    function dispatchTasks(): void {
      while (!signal.aborted && activeCount < concurrency) {
        const id = queue.ready.take();
        if (id === undefined) {
          break;
        }
        pendingIds.delete(id);
        activeCount++;
        executeTask(tasksById.get(id)!).then(() => {
          activeCount--;
          dispatchTasks();
        });
      }

      if (activeCount === 0) {
        signal.removeEventListener('abort', cancelPendingTasks);
        resolve({ success, results, completionOrder });
      }
    }
  });

  function completeTask(result: TaskResult): void {
    const { taskId, status, attempts } = result;
    results.set(taskId, result);
    if (status !== 'succeeded') {
      success = false;
    }
    if (status === 'succeeded' || status === 'failed') {
      completionOrder.push(taskId);
    }
    notify({ type: 'complete', taskId, status, attempts });
  }

  function cancelPendingTasks(): void {
    for (const taskId of pendingIds) {
      pendingIds.delete(taskId);
      completeTask({ taskId, status: 'cancelled', attempts: 0 });
    }
  }

  function skipDependents(failedId: string): void {
    const blockedIds = [failedId];
    for (const id of blockedIds) {
      for (const taskId of dependentsById.get(id)!) {
        if (pendingIds.delete(taskId)) {
          blockedIds.push(taskId);
          completeTask({ taskId, status: 'skipped', attempts: 0 });
        }
      }
    }
  }

  async function executeTask(task: Task): Promise<void> {
    const { id: taskId, retry, run } = task;
    const outputs = dependencyOutputs(task.dependencies ?? [], results);

    let attempts = 0;
    while (!signal.aborted) {
      notify({ type: 'start', taskId, attempt: attempts + 1 });
      if (signal.aborted) {
        break;
      }

      attempts++;
      let output: unknown;
      try {
        output = await run({ taskId, attempt: attempts, signal, outputs });
      } catch (error) {
        if (signal.aborted) {
          break;
        }
        if (attempts <= (retry?.maxRetries ?? 0)) {
          notify({ type: 'retry', taskId, attempt: attempts, error });
          await waitForRetry(retry?.delayMs ?? 0, signal);
          continue;
        }

        completeTask({ taskId, attempts, status: 'failed', error });
        if (failFast) {
          failure.abort();
        } else {
          skipDependents(taskId);
        }
        return;
      }

      completeTask({ taskId, attempts, status: 'succeeded', output });
      queue.releaseDependents(taskId);
      return;
    }

    completeTask({ taskId, attempts, status: 'cancelled' });
  }
}

function dependencyOutputs(
  dependencyIds: readonly string[],
  results: ReadonlyMap<string, TaskResult>,
): TaskContext['outputs'] {
  const outputs = new Map<string, unknown>();
  for (const id of dependencyIds) {
    const result = results.get(id)!;
    if (result.status === 'succeeded') {
      outputs.set(id, result.output);
    }
  }

  // Keep the backing map private, including in the third argument to forEach.
  const view: ReadonlyMap<string, unknown> = {
    size: outputs.size,
    get: id => outputs.get(id),
    has: id => outputs.has(id),
    entries: () => outputs.entries(),
    keys: () => outputs.keys(),
    values: () => outputs.values(),
    [Symbol.iterator]: () => outputs.entries(),
    forEach(callback, thisArg) {
      outputs.forEach((output, id) => callback.call(thisArg, output, id, view));
    },
  };
  return Object.freeze(view);
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  // Node converts delays above the signed 32-bit timer limit to 1 ms.
  while (delayMs > 0 && !signal.aborted) {
    const interval = Math.min(delayMs, 2_147_483_647);
    await new Promise<void>(resolve => {
      const timer = setTimeout(finishWait, Math.ceil(interval));
      signal.addEventListener('abort', finishWait, { once: true });

      function finishWait(): void {
        clearTimeout(timer);
        signal.removeEventListener('abort', finishWait);
        resolve();
      }
    });
    delayMs -= interval;
  }
}
