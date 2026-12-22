import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { collectDependents, insertSorted, validateGraph, validateTaskConfig } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from './types.ts';

type EventListener = (event: RunEvent) => void;

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, TaskDefinition>();
  #listeners: readonly { readonly notify: EventListener }[] = [];

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError(
        'concurrency',
        `concurrency must be Infinity or an integer >= 1, got ${concurrency}`,
      );
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        `failureMode must be "fail-fast" or "continue-on-error", got ${String(failureMode)}`,
      );
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskConfig(task);
    if (this.#tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    // Copy the definition so that later changes by the caller cannot affect the graph.
    this.#tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { maxRetries: task.retry.maxRetries, delayMs: task.retry.delayMs },
      run: (ctx) => task.run(ctx),
    });
    return this;
  }

  onEvent(listener: EventListener): () => void {
    // A distinct object per registration lets the same function be registered more than once.
    const registration = { notify: listener };
    this.#listeners = [...this.#listeners, registration];

    return () => {
      this.#listeners = this.#listeners.filter((other) => other !== registration);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const graphRun = new GraphRun({
      tasks: new Map(this.#tasks),
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      emit: (event) => this.#emit(event),
    });
    const externalSignals = [this.#signal, signal].filter((source) => source !== undefined);
    return graphRun.execute(externalSignals);
  }

  #emit(event: RunEvent): void {
    for (const listener of this.#listeners) {
      try {
        listener.notify(event);
      } catch {
        // Listeners only observe: a broken one must not change the outcome of the run.
      }
    }
  }
}

interface GraphRunConfig {
  readonly tasks: ReadonlyMap<string, TaskDefinition>;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly emit: EventListener;
}

/** The state of a single execution of an already validated graph. */
class GraphRun {
  readonly #config: GraphRunConfig;
  readonly #abortController = new AbortController();
  readonly #dependentsById: ReadonlyMap<string, readonly string[]>;

  readonly #unstartedIds: Set<string>;
  readonly #unmetDepCounts = new Map<string, number>();
  /** Unstarted tasks whose dependencies all succeeded, in lexicographical order. */
  readonly #readyIds: string[] = [];
  #runningCount = 0;

  readonly #results = new Map<string, TaskResult>();
  readonly #settledOrder: string[] = [];
  #resolveAllSettled!: () => void;
  readonly #allSettled = new Promise<void>((resolve) => {
    this.#resolveAllSettled = resolve;
  });

  constructor(config: GraphRunConfig) {
    this.#config = config;
    this.#dependentsById = collectDependents(config.tasks.values());
    this.#unstartedIds = new Set(config.tasks.keys());

    for (const task of config.tasks.values()) {
      const depCount = task.deps?.length ?? 0;
      this.#unmetDepCounts.set(task.id, depCount);
      if (depCount === 0) {
        insertSorted(this.#readyIds, task.id);
      }
    }
  }

  async execute(externalSignals: readonly AbortSignal[]): Promise<RunSummary> {
    if (this.#config.tasks.size === 0) {
      return this.#summarize();
    }

    const stopListening = this.#listenForAbort(externalSignals);
    try {
      this.#startReadyTasks();
      await this.#allSettled;
    } finally {
      stopListening();
    }
    return this.#summarize();
  }

  #listenForAbort(externalSignals: readonly AbortSignal[]): () => void {
    const handleAbort = (reason: unknown): void => {
      this.#abortController.abort(reason);
      this.#cancelUnstartedTasks();
    };

    const removers = externalSignals.map((signal) => {
      const listener = (): void => handleAbort(signal.reason);
      signal.addEventListener('abort', listener, { once: true });
      return () => signal.removeEventListener('abort', listener);
    });

    const abortedSignal = externalSignals.find((signal) => signal.aborted);
    if (abortedSignal !== undefined) {
      handleAbort(abortedSignal.reason);
    }

    return () => {
      for (const remove of removers) {
        remove();
      }
    };
  }

  #startReadyTasks(): void {
    // Event listeners and tasks may abort the run synchronously, so check before every start.
    while (
      !this.#abortController.signal.aborted &&
      this.#runningCount < this.#config.concurrency &&
      this.#readyIds.length > 0
    ) {
      const taskId = this.#readyIds.shift()!;
      this.#unstartedIds.delete(taskId);
      this.#runningCount += 1;
      void this.#runTask(this.#config.tasks.get(taskId)!);
    }
  }

  /**
   * Runs all attempts of a task and settles it.
   * Settling happens in the same tick as the failure, so that when several tasks reject together
   * the first one aborts the run before the others are classified.
   */
  async #runTask(task: TaskDefinition): Promise<void> {
    const { signal } = this.#abortController;
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;

    for (let attempt = 1; ; attempt += 1) {
      const ctx: TaskContext = {
        taskId: task.id,
        attempt,
        signal,
        results: this.#collectDepValues(task),
      };
      this.#config.emit({ type: 'task:start', taskId: task.id, attempt });

      let value: unknown;
      try {
        value = await task.run(ctx);
      } catch (error) {
        if (signal.aborted) {
          this.#finishRunningTask({ id: task.id, status: 'cancelled', attempts: attempt, error });
          return;
        }
        if (attempt > maxRetries) {
          this.#finishRunningTask({ id: task.id, status: 'failed', attempts: attempt, error });
          return;
        }

        this.#config.emit({ type: 'task:retry', taskId: task.id, attempt, error });
        await waitUnlessAborted(delayMs, signal);
        if (signal.aborted) {
          this.#finishRunningTask({ id: task.id, status: 'cancelled', attempts: attempt, error });
          return;
        }
        continue;
      }

      this.#finishRunningTask({ id: task.id, status: 'succeeded', attempts: attempt, value });
      return;
    }
  }

  #collectDepValues(task: TaskDefinition): ReadonlyMap<string, unknown> {
    const depValues = new Map<string, unknown>();
    for (const depId of task.deps ?? []) {
      depValues.set(depId, this.#results.get(depId)?.value);
    }
    return depValues;
  }

  #finishRunningTask(result: TaskResult): void {
    this.#runningCount -= 1;
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.#settledOrder.push(result.id);
    }

    const abortsRun = result.status === 'failed' && this.#config.failureMode === 'fail-fast';
    if (abortsRun) {
      this.#abortController.abort(result.error);
    }

    this.#settle(result);

    if (abortsRun) {
      this.#cancelUnstartedTasks();
    } else if (result.status === 'failed') {
      this.#skipDependents(result.id);
    } else if (result.status === 'succeeded') {
      this.#releaseDependents(result.id);
    }

    this.#startReadyTasks();
  }

  #releaseDependents(taskId: string): void {
    for (const dependentId of this.#dependentsById.get(taskId) ?? []) {
      const unmetDepCount = this.#unmetDepCounts.get(dependentId)! - 1;
      this.#unmetDepCounts.set(dependentId, unmetDepCount);
      if (unmetDepCount === 0) {
        insertSorted(this.#readyIds, dependentId);
      }
    }
  }

  #skipDependents(failedId: string): void {
    const blockedIds = [failedId];
    // The array grows while it is iterated, which walks the dependents breadth-first.
    for (const blockedId of blockedIds) {
      for (const dependentId of this.#dependentsById.get(blockedId) ?? []) {
        if (this.#unstartedIds.has(dependentId)) {
          this.#settleUnstartedTask(dependentId, 'skipped');
          blockedIds.push(dependentId);
        }
      }
    }
  }

  #cancelUnstartedTasks(): void {
    for (const taskId of this.#unstartedIds) {
      this.#settleUnstartedTask(taskId, 'cancelled');
    }
  }

  #settleUnstartedTask(taskId: string, status: 'skipped' | 'cancelled'): void {
    this.#unstartedIds.delete(taskId);
    this.#settle({ id: taskId, status, attempts: 0 });
  }

  #settle(result: TaskResult): void {
    this.#results.set(result.id, result);
    this.#config.emit({
      type: 'task:complete',
      taskId: result.id,
      status: result.status,
      attempts: result.attempts,
    });

    if (this.#results.size === this.#config.tasks.size) {
      this.#resolveAllSettled();
    }
  }

  #summarize(): RunSummary {
    // Report results in registration order, whatever order the tasks settled in.
    const results = new Map<string, TaskResult>();
    for (const taskId of this.#config.tasks.keys()) {
      results.set(taskId, this.#results.get(taskId)!);
    }

    const succeeded = [...results.values()].every((result) => result.status === 'succeeded');
    return { succeeded, results, order: this.#settledOrder };
  }
}

/** Resolves after the delay, or as soon as the signal aborts. */
function waitUnlessAborted(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, delayMs);
    signal.addEventListener('abort', finish, { once: true });
  });
}
