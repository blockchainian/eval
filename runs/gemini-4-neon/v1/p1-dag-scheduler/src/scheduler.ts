import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  compareIds,
  StringMinHeap,
  validateGraph,
  validateRetryPolicy,
  validateTaskId,
} from './graph.ts';
import type {
  FailureMode,
  RetryPolicy,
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
  readonly retry?: RetryPolicy;
  readonly run: (ctx: TaskContext) => Promise<unknown> | unknown;
}

interface ListenerEntry {
  readonly listener: (event: RunEvent) => void;
}

function waitWithAbort(delayMs: number, signal: AbortSignal): Promise<boolean> {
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
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly optionsSignal?: AbortSignal;
  private readonly tasks = new Map<string, NormalizedTask>();
  private readonly listeners = new Set<ListenerEntry>();

  constructor(options?: SchedulerOptions) {
    const concurrency = options?.concurrency ?? Infinity;
    if (
      concurrency !== Infinity &&
      (typeof concurrency !== 'number' || !Number.isInteger(concurrency) || concurrency < 1)
    ) {
      throw new InvalidConfigError(
        'concurrency',
        'concurrency must be Infinity or a positive integer',
      );
    }

    const failureMode = options?.failureMode ?? 'fail-fast';
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        'failureMode must be "fail-fast" or "continue-on-error"',
      );
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.optionsSignal = options?.signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);
    if (this.tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }

    const deps = task.deps ? Array.from(new Set(task.deps)) : [];
    const retry = task.retry ? { ...task.retry } : undefined;

    this.tasks.set(task.id, {
      id: task.id,
      deps,
      retry,
      run: task.run,
    });

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry: ListenerEntry = { listener };
    this.listeners.add(entry);
    return () => {
      this.listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph(Array.from(this.tasks.values()));
  }

  private emit(event: RunEvent): void {
    for (const entry of Array.from(this.listeners)) {
      if (this.listeners.has(entry)) {
        entry.listener(event);
      }
    }
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const tasks = Array.from(this.tasks.values());
    validateGraph(tasks);

    if (tasks.length === 0) {
      return {
        succeeded: true,
        results: new Map<string, TaskResult>(),
        order: [],
      };
    }

    const results = new Map<string, TaskResult>();
    const order: string[] = [];

    const isPreAborted = Boolean(this.optionsSignal?.aborted || signal?.aborted);
    if (isPreAborted) {
      const sortedIds = tasks.map((t) => t.id).sort(compareIds);
      for (const taskId of sortedIds) {
        const result: TaskResult = { id: taskId, status: 'cancelled', attempts: 0 };
        results.set(taskId, result);
        this.emit({ type: 'task:complete', taskId, status: 'cancelled', attempts: 0 });
      }
      return {
        succeeded: false,
        results,
        order,
      };
    }

    const internalController = new AbortController();
    const taskMap = new Map<string, NormalizedTask>();
    const remainingDeps = new Map<string, number>();
    const dependents = new Map<string, string[]>();
    const status = new Map<string, TaskStatus>();
    const succeededValues = new Map<string, unknown>();

    for (const task of tasks) {
      taskMap.set(task.id, task);
      remainingDeps.set(task.id, task.deps.length);
      dependents.set(task.id, []);
      status.set(task.id, 'pending');
    }

    for (const task of tasks) {
      for (const depId of task.deps) {
        dependents.get(depId)!.push(task.id);
      }
    }

    const readyQueue = new StringMinHeap();
    for (const task of tasks) {
      if (task.deps.length === 0) {
        readyQueue.push(task.id);
      }
    }

    let activeCount = 0;
    let aborted = false;
    let resolveRun!: (summary: RunSummary) => void;

    const runPromise = new Promise<RunSummary>((resolve) => {
      resolveRun = resolve;
    });

    const checkDone = (): void => {
      if (activeCount === 0 && results.size === tasks.length) {
        let allSucceeded = true;
        for (const res of results.values()) {
          if (res.status !== 'succeeded') {
            allSucceeded = false;
            break;
          }
        }
        resolveRun({
          succeeded: allSucceeded,
          results,
          order,
        });
      }
    };

    const settleTask = (result: TaskResult): void => {
      status.set(result.id, result.status);
      results.set(result.id, result);
      if (result.status === 'succeeded' || result.status === 'failed') {
        order.push(result.id);
      }
      this.emit({
        type: 'task:complete',
        taskId: result.id,
        status: result.status,
        attempts: result.attempts,
      });
    };

    const cancelPendingTasks = (): void => {
      readyQueue.clear();
      const pendingIds: string[] = [];
      for (const [id, st] of status) {
        if (st === 'pending') {
          pendingIds.push(id);
        }
      }
      pendingIds.sort(compareIds);
      for (const id of pendingIds) {
        settleTask({ id, status: 'cancelled', attempts: 0 });
      }
    };

    const triggerAbort = (reason?: unknown): void => {
      if (aborted) {
        return;
      }
      aborted = true;
      internalController.abort(reason);
      cancelPendingTasks();
      checkDone();
    };

    const skipDependents = (failedTaskId: string): void => {
      const toSkip = new Set<string>();
      const queue: string[] = [...(dependents.get(failedTaskId) ?? [])];

      while (queue.length > 0) {
        const current = queue.shift()!;
        if (toSkip.has(current)) {
          continue;
        }
        if (status.get(current) === 'pending') {
          toSkip.add(current);
          for (const next of dependents.get(current) ?? []) {
            if (!toSkip.has(next)) {
              queue.push(next);
            }
          }
        }
      }

      const sortedSkipIds = Array.from(toSkip).sort(compareIds);
      for (const id of sortedSkipIds) {
        settleTask({ id, status: 'skipped', attempts: 0 });
      }
    };

    const executeTask = async (task: NormalizedTask): Promise<void> => {
      const maxRetries = task.retry?.maxRetries ?? 0;
      const delayMs = task.retry?.delayMs ?? 0;
      const depResults = new Map<string, unknown>();
      for (const depId of task.deps) {
        depResults.set(depId, succeededValues.get(depId));
      }

      let attempts = 0;

      try {
        while (true) {
          if (internalController.signal.aborted) {
            settleTask({ id: task.id, status: 'cancelled', attempts });
            return;
          }

          attempts += 1;
          this.emit({ type: 'task:start', taskId: task.id, attempt: attempts });

          const ctx: TaskContext = {
            taskId: task.id,
            attempt: attempts,
            signal: internalController.signal,
            results: depResults,
          };

          let succeeded = false;
          let value: unknown;
          let error: unknown;

          try {
            value = await task.run(ctx);
            succeeded = true;
          } catch (err) {
            error = err;
          }

          if (succeeded) {
            succeededValues.set(task.id, value);
            settleTask({ id: task.id, status: 'succeeded', attempts, value });
            if (!aborted) {
              for (const depId of dependents.get(task.id) ?? []) {
                if (status.get(depId) !== 'pending') {
                  continue;
                }
                const nextRemaining = remainingDeps.get(depId)! - 1;
                remainingDeps.set(depId, nextRemaining);
                if (nextRemaining === 0) {
                  readyQueue.push(depId);
                }
              }
            }
            return;
          }

          if (internalController.signal.aborted) {
            settleTask({ id: task.id, status: 'cancelled', attempts });
            return;
          }

          if (attempts <= maxRetries) {
            this.emit({ type: 'task:retry', taskId: task.id, attempt: attempts, error });
            const waited = await waitWithAbort(delayMs, internalController.signal);
            if (!waited || internalController.signal.aborted) {
              settleTask({ id: task.id, status: 'cancelled', attempts });
              return;
            }
            continue;
          }

          settleTask({ id: task.id, status: 'failed', attempts, error });
          if (this.failureMode === 'fail-fast') {
            triggerAbort(error);
          } else {
            skipDependents(task.id);
          }
          return;
        }
      } finally {
        activeCount -= 1;
        schedule();
        checkDone();
      }
    };

    let isScheduling = false;
    const schedule = (): void => {
      if (isScheduling) {
        return;
      }
      isScheduling = true;
      try {
        while (!aborted && activeCount < this.concurrency && readyQueue.size > 0) {
          const nextId = readyQueue.pop()!;
          if (status.get(nextId) !== 'pending') {
            continue;
          }
          status.set(nextId, 'running');
          activeCount += 1;
          const task = taskMap.get(nextId)!;
          void executeTask(task);
        }
      } finally {
        isScheduling = false;
      }
    };

    const onOptionsAbort = (): void => {
      triggerAbort(this.optionsSignal?.reason);
    };
    const onRunAbort = (): void => {
      triggerAbort(signal?.reason);
    };

    this.optionsSignal?.addEventListener('abort', onOptionsAbort, { once: true });
    signal?.addEventListener('abort', onRunAbort, { once: true });

    try {
      schedule();
      checkDone();
      return await runPromise;
    } finally {
      this.optionsSignal?.removeEventListener('abort', onOptionsAbort);
      signal?.removeEventListener('abort', onRunAbort);
    }
  }
}
