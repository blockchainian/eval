import { InvalidConfigError } from './errors.ts';
import { compareTaskIds, MinHeap, validateTaskGraph } from './graph.ts';
import type {
  LifecycleEvent,
  LifecycleListener,
  RunOptions,
  RunResult,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
  Unsubscribe,
} from './types.ts';

interface Subscription {
  readonly listener: LifecycleListener;
  active: boolean;
}

function createReadOnlyMapView<K, V>(source: Map<K, V>): ReadonlyMap<K, V> {
  return new Proxy(source, {
    get(target, prop) {
      if (prop === 'set' || prop === 'delete' || prop === 'clear') {
        return () => {
          throw new TypeError('Dependency outputs map is read-only');
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }
  if (delayMs === 0) {
    return Promise.resolve(true);
  }
  return new Promise<boolean>((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, delayMs);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function snapshotTasks(tasks: readonly TaskDefinition[]): readonly TaskDefinition[] {
  if (!Array.isArray(tasks)) {
    return tasks;
  }
  return tasks.map((task) => {
    if (typeof task !== 'object' || task === null) {
      return task;
    }
    const copy: {
      id: string;
      dependencies?: readonly string[];
      retry?: { maxRetries: number; delayMs?: number };
      run: TaskDefinition['run'];
    } = {
      id: task.id,
      run: task.run,
    };
    if (task.dependencies !== undefined) {
      copy.dependencies = Array.isArray(task.dependencies)
        ? [...task.dependencies]
        : task.dependencies;
    }
    if (task.retry !== undefined) {
      copy.retry =
        typeof task.retry === 'object' && task.retry !== null
          ? { ...task.retry }
          : task.retry;
    }
    return copy;
  });
}

function snapshotOptions(options?: SchedulerOptions): SchedulerOptions | undefined {
  if (options === undefined || typeof options !== 'object' || options === null) {
    return options;
  }
  return { ...options };
}

export class DagScheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #options?: SchedulerOptions;
  readonly #subscriptions = new Set<Subscription>();

  constructor(tasks: readonly TaskDefinition[], options?: SchedulerOptions) {
    this.#tasks = snapshotTasks(tasks);
    this.#options = snapshotOptions(options);
  }

  validate(): void {
    validateTaskGraph(this.#tasks, this.#options);
  }

  getTopologicalOrder(): string[] {
    const graph = validateTaskGraph(this.#tasks, this.#options);
    return [...graph.topologicalOrder];
  }

  subscribe(listener: LifecycleListener): Unsubscribe {
    const sub: Subscription = { listener, active: true };
    this.#subscriptions.add(sub);
    return () => {
      if (!sub.active) return;
      sub.active = false;
      this.#subscriptions.delete(sub);
    };
  }

  #emit(event: LifecycleEvent): void {
    if (this.#subscriptions.size === 0) return;
    const snapshot = [...this.#subscriptions];
    for (const sub of snapshot) {
      if (sub.active) {
        sub.listener(event);
      }
    }
  }

  async run(runOptions?: RunOptions): Promise<RunResult> {
    if (runOptions !== undefined && (typeof runOptions !== 'object' || runOptions === null)) {
      throw new InvalidConfigError('runOptions', 'Invalid run options: expected an object');
    }
    if (runOptions?.signal !== undefined && !(runOptions.signal instanceof AbortSignal)) {
      throw new InvalidConfigError('signal', 'Invalid signal: must be an AbortSignal');
    }

    const graph = validateTaskGraph(this.#tasks, this.#options);
    const totalTasks = graph.tasks.size;

    if (totalTasks === 0) {
      return {
        success: true,
        results: new Map<string, TaskResult>(),
        completionOrder: [],
      };
    }

    const configSignal = graph.options.signal;
    const runSignal = runOptions?.signal;
    const runController = new AbortController();

    const results = new Map<string, TaskResult>();
    const completionOrder: string[] = [];

    const settleTask = (result: TaskResult): void => {
      if (results.has(result.taskId)) return;
      results.set(result.taskId, result);
      if (result.status === 'succeeded' || result.status === 'failed') {
        completionOrder.push(result.taskId);
      }
      this.#emit({
        type: 'task:complete',
        taskId: result.taskId,
        status: result.status,
        attempts: result.attempts,
      });
    };

    if (configSignal?.aborted || runSignal?.aborted) {
      const reason = configSignal?.aborted ? configSignal.reason : runSignal?.reason;
      runController.abort(reason);
      for (const taskId of graph.topologicalOrder) {
        settleTask({ taskId, status: 'cancelled', attempts: 0 });
      }
      return {
        success: false,
        results,
        completionOrder,
      };
    }

    const { concurrency, failureMode } = graph.options;
    const outputs = new Map<string, unknown>();
    const remainingDeps = new Map<string, number>();
    const started = new Set<string>();
    const readyQueue = new MinHeap<string>(compareTaskIds);

    for (const [id, task] of graph.tasks) {
      const count = task.dependencies.length;
      remainingDeps.set(id, count);
      if (count === 0) {
        readyQueue.push(id);
      }
    }

    let activeCount = 0;
    let dispatching = false;
    let settledRun = false;
    let resolveRun!: (result: RunResult) => void;

    const runPromise = new Promise<RunResult>((resolve) => {
      resolveRun = resolve;
    });

    const checkDone = (): void => {
      if (settledRun) return;
      if (activeCount === 0 && results.size === totalTasks) {
        settledRun = true;
        let allSucceeded = true;
        for (const result of results.values()) {
          if (result.status !== 'succeeded') {
            allSucceeded = false;
            break;
          }
        }
        resolveRun({
          success: allSucceeded,
          results,
          completionOrder,
        });
      }
    };

    const triggerCancel = (reason: unknown): void => {
      if (runController.signal.aborted) return;
      runController.abort(reason);
      readyQueue.clear();
      for (const taskId of graph.topologicalOrder) {
        if (!started.has(taskId) && !results.has(taskId)) {
          settleTask({ taskId, status: 'cancelled', attempts: 0 });
        }
      }
      checkDone();
    };

    const skipDependents = (failedTaskId: string): void => {
      const toSkip = new Set<string>();
      const queue: string[] = [...graph.dependents.get(failedTaskId)!];
      while (queue.length > 0) {
        const depId = queue.shift()!;
        if (toSkip.has(depId) || results.has(depId)) continue;
        toSkip.add(depId);
        for (const nextId of graph.dependents.get(depId)!) {
          if (!toSkip.has(nextId) && !results.has(nextId)) {
            queue.push(nextId);
          }
        }
      }
      for (const taskId of graph.topologicalOrder) {
        if (toSkip.has(taskId)) {
          settleTask({ taskId, status: 'skipped', attempts: 0 });
        }
      }
    };

    const executeTask = async (taskId: string): Promise<void> => {
      const task = graph.tasks.get(taskId)!;
      const directDeps = new Map<string, unknown>();
      for (const depId of task.dependencies) {
        directDeps.set(depId, outputs.get(depId));
      }
      const readOnlyDeps = createReadOnlyMapView(directDeps);

      try {
        for (let attempt = 1; ; attempt += 1) {
          if (runController.signal.aborted) {
            settleTask({ taskId, status: 'cancelled', attempts: attempt - 1 });
            return;
          }

          this.#emit({ type: 'task:start', taskId, attempt });

          const context: TaskContext = {
            taskId,
            attempt,
            signal: runController.signal,
            dependencies: readOnlyDeps,
          };

          try {
            const value = await task.run(context);
            outputs.set(taskId, value);
            settleTask({ taskId, status: 'succeeded', attempts: attempt, value });

            if (!runController.signal.aborted) {
              for (const dependentId of graph.dependents.get(taskId)!) {
                if (results.has(dependentId)) continue;
                const nextRemaining = remainingDeps.get(dependentId)! - 1;
                remainingDeps.set(dependentId, nextRemaining);
                if (nextRemaining === 0) {
                  readyQueue.push(dependentId);
                }
              }
            }
            return;
          } catch (error: unknown) {
            if (runController.signal.aborted) {
              settleTask({ taskId, status: 'cancelled', attempts: attempt });
              return;
            }

            if (attempt <= task.retry.maxRetries) {
              this.#emit({ type: 'task:retry', taskId, attempt, error });
              const waited = await waitForRetryDelay(task.retry.delayMs, runController.signal);
              if (!waited || runController.signal.aborted) {
                settleTask({ taskId, status: 'cancelled', attempts: attempt });
                return;
              }
              continue;
            }

            settleTask({ taskId, status: 'failed', attempts: attempt, error });
            if (failureMode === 'fail-fast') {
              triggerCancel(error);
            } else {
              skipDependents(taskId);
            }
            return;
          }
        }
      } finally {
        activeCount -= 1;
        dispatch();
      }
    };

    const dispatch = (): void => {
      if (dispatching) return;
      dispatching = true;
      try {
        while (
          !runController.signal.aborted &&
          activeCount < concurrency &&
          readyQueue.size > 0
        ) {
          const nextId = readyQueue.pop()!;
          if (results.has(nextId)) continue;
          started.add(nextId);
          activeCount += 1;
          void executeTask(nextId);
        }
      } finally {
        dispatching = false;
      }
      checkDone();
    };

    const onConfigAbort = (): void => {
      triggerCancel(configSignal?.reason);
    };
    const onRunAbort = (): void => {
      triggerCancel(runSignal?.reason);
    };

    configSignal?.addEventListener('abort', onConfigAbort, { once: true });
    runSignal?.addEventListener('abort', onRunAbort, { once: true });

    try {
      dispatch();
      return await runPromise;
    } finally {
      configSignal?.removeEventListener('abort', onConfigAbort);
      runSignal?.removeEventListener('abort', onRunAbort);
    }
  }
}
