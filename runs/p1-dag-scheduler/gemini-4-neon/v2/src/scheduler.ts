import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  LexMinHeap,
  topologicalSort,
  validateGraph,
  validateRetryPolicy,
  validateTaskId,
} from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
  TaskStatus,
} from './types.ts';

interface NormalizedTask {
  readonly id: string;
  readonly deps: readonly string[];
  readonly retry?: TaskDefinition['retry'];
  readonly run: TaskDefinition['run'];
}

interface ListenerEntry {
  readonly fn: (event: RunEvent) => void;
}

function delayWithAbort(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs <= 0) {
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

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal?: AbortSignal;
  readonly #tasks: NormalizedTask[] = [];
  readonly #taskIds = new Set<string>();
  readonly #listeners = new Set<ListenerEntry>();

  constructor(options?: SchedulerOptions) {
    const concurrency = options?.concurrency ?? Infinity;

    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer >= 1.');
    }

    const failureMode = options?.failureMode ?? 'fail-fast';

    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'failureMode must be "fail-fast" or "continue-on-error".');
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = options?.signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);

    if (this.#taskIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.retry);

    const uniqueDeps = task.deps ? Array.from(new Set(task.deps)) : [];
    const normalized: NormalizedTask = {
      id: task.id,
      deps: uniqueDeps,
      retry: task.retry ? { ...task.retry } : undefined,
      run: task.run,
    };

    this.#taskIds.add(task.id);
    this.#tasks.push(normalized);

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry: ListenerEntry = { fn: listener };
    this.#listeners.add(entry);

    return () => {
      this.#listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph(this.#tasks);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const tasks = [...this.#tasks];
    const sortedIds = topologicalSort(tasks);

    if (tasks.length === 0) {
      return {
        succeeded: true,
        results: new Map(),
        order: [],
      };
    }

    const externalSignals = Array.from(
      new Set([this.#signal, signal].filter((s): s is AbortSignal => s !== undefined)),
    );

    const results = new Map<string, TaskResult>();
    const order: string[] = [];

    if (externalSignals.some((s) => s.aborted)) {
      for (const id of sortedIds) {
        const result: TaskResult = { id, status: 'cancelled', attempts: 0 };
        results.set(id, result);
        this.#emit({ type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 });
      }

      return {
        succeeded: false,
        results,
        order,
      };
    }

    const taskMap = new Map<string, NormalizedTask>();
    const status = new Map<string, TaskStatus>();
    const inDegree = new Map<string, number>();
    const dependents = new Map<string, string[]>();

    for (const task of tasks) {
      taskMap.set(task.id, task);
      status.set(task.id, 'pending');
      inDegree.set(task.id, task.deps.length);
      dependents.set(task.id, []);
    }

    for (const task of tasks) {
      for (const depId of task.deps) {
        dependents.get(depId)!.push(task.id);
      }
    }

    const ready = new LexMinHeap();

    for (const task of tasks) {
      if (task.deps.length === 0) {
        ready.push(task.id);
      }
    }

    const runAbortController = new AbortController();
    let activeCount = 0;
    let resolved = false;
    let resolveRun!: (summary: RunSummary) => void;

    const runPromise = new Promise<RunSummary>((resolve) => {
      resolveRun = resolve;
    });

    const checkDone = (): void => {
      if (!resolved && activeCount === 0 && results.size === tasks.length) {
        resolved = true;
        let succeeded = true;

        for (const result of results.values()) {
          if (result.status !== 'succeeded') {
            succeeded = false;
            break;
          }
        }

        resolveRun({ succeeded, results, order });
      }
    };

    const cancelPendingTasks = (): void => {
      ready.clear();

      for (const id of sortedIds) {
        if (status.get(id) === 'pending') {
          status.set(id, 'cancelled');
          results.set(id, { id, status: 'cancelled', attempts: 0 });
          this.#emit({ type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 });
        }
      }
    };

    const skipDependents = (failedId: string): void => {
      const queue: string[] = [...dependents.get(failedId)!];

      while (queue.length > 0) {
        const depId = queue.shift()!;

        if (status.get(depId) !== 'pending') {
          continue;
        }

        status.set(depId, 'skipped');
        results.set(depId, { id: depId, status: 'skipped', attempts: 0 });
        this.#emit({ type: 'task:complete', taskId: depId, status: 'skipped', attempts: 0 });

        for (const nextId of dependents.get(depId)!) {
          if (status.get(nextId) === 'pending') {
            queue.push(nextId);
          }
        }
      }
    };

    const onTaskFinished = (result: TaskResult): void => {
      activeCount--;
      status.set(result.id, result.status);
      results.set(result.id, result);

      if (result.status === 'succeeded' || result.status === 'failed') {
        order.push(result.id);
      }

      this.#emit({
        type: 'task:complete',
        taskId: result.id,
        status: result.status,
        attempts: result.attempts,
      });

      if (result.status === 'succeeded') {
        if (!runAbortController.signal.aborted) {
          for (const dependentId of dependents.get(result.id)!) {
            if (status.get(dependentId) !== 'pending') {
              continue;
            }

            const nextDegree = inDegree.get(dependentId)! - 1;
            inDegree.set(dependentId, nextDegree);

            if (nextDegree === 0) {
              ready.push(dependentId);
            }
          }
        }
      } else if (result.status === 'failed') {
        if (this.#failureMode === 'fail-fast') {
          runAbortController.abort();
          cancelPendingTasks();
        } else {
          skipDependents(result.id);
        }
      }

      dispatch();
      checkDone();
    };

    const executeTask = async (task: NormalizedTask): Promise<void> => {
      const depResults = new Map<string, unknown>();

      for (const depId of task.deps) {
        depResults.set(depId, results.get(depId)!.value);
      }

      const maxRetries = task.retry?.maxRetries ?? 0;
      const delayMs = task.retry?.delayMs ?? 0;

      for (let attempt = 1; ; attempt++) {
        const ctx: TaskContext = {
          taskId: task.id,
          attempt,
          signal: runAbortController.signal,
          results: depResults,
        };

        this.#emit({ type: 'task:start', taskId: task.id, attempt });

        try {
          const value = await task.run(ctx);
          onTaskFinished({
            id: task.id,
            status: 'succeeded',
            attempts: attempt,
            value,
          });
          return;
        } catch (error: unknown) {
          if (runAbortController.signal.aborted) {
            onTaskFinished({
              id: task.id,
              status: 'cancelled',
              attempts: attempt,
            });
            return;
          }

          if (attempt <= maxRetries) {
            this.#emit({ type: 'task:retry', taskId: task.id, attempt, error });

            const waited = await delayWithAbort(delayMs, runAbortController.signal);

            if (!waited || runAbortController.signal.aborted) {
              onTaskFinished({
                id: task.id,
                status: 'cancelled',
                attempts: attempt,
              });
              return;
            }

            continue;
          }

          onTaskFinished({
            id: task.id,
            status: 'failed',
            attempts: attempt,
            error,
          });
          return;
        }
      }
    };

    const dispatch = (): void => {
      while (!runAbortController.signal.aborted && activeCount < this.#concurrency && ready.size > 0) {
        const nextId = ready.pop()!;

        if (status.get(nextId) !== 'pending') {
          continue;
        }

        status.set(nextId, 'running');
        activeCount++;
        void executeTask(taskMap.get(nextId)!);
      }
    };

    const onExternalAbort = (): void => {
      runAbortController.abort();
      cancelPendingTasks();
      checkDone();
    };

    for (const externalSignal of externalSignals) {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      dispatch();
      checkDone();
      return await runPromise;
    } finally {
      for (const externalSignal of externalSignals) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  #emit(event: RunEvent): void {
    for (const entry of [...this.#listeners]) {
      entry.fn(event);
    }
  }
}
