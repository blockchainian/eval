import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { topologicalSort, validateGraph } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import { waitForRetryDelay } from './retry-delay.ts';
import { validateRetryPolicy, validateTaskId } from './task-config.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
} from './types.ts';

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #subscriptions = new Set<{ readonly listener: (event: RunEvent) => void }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        "failureMode must be 'fail-fast' or 'continue-on-error'",
      );
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);
    if (this.#tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    validateRetryPolicy(task);

    // Store a copy so that later changes to the caller's object have no effect.
    this.#tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: (ctx) => task.run(ctx),
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = { listener };
    this.#subscriptions.add(subscription);
    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const taskRun = new TaskGraphRun({
      tasks: [...this.#tasks.values()],
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      emit: (event) => this.#emit(event),
    });
    const externalSignals = [this.#signal, signal].filter((source) => source !== undefined);

    return taskRun.execute(externalSignals);
  }

  #emit(event: RunEvent): void {
    for (const subscription of [...this.#subscriptions]) {
      // An earlier listener may have removed this one.
      if (!this.#subscriptions.has(subscription)) {
        continue;
      }
      try {
        subscription.listener(event);
      } catch {
        // Listeners only observe: their failures must not affect the run.
      }
    }
  }
}

interface TaskNode {
  readonly task: TaskDefinition;
  readonly dependents: TaskNode[];
  unmetDepCount: number;
  started: boolean;
}

interface TaskGraphRunOptions {
  readonly tasks: readonly TaskDefinition[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly emit: (event: RunEvent) => void;
}

/**
 * The state of a single `run()` call.
 *
 * Listeners and abort handlers may call back into the run, so every state change
 * is recorded in full before any of them is called.
 */
class TaskGraphRun {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #emit: (event: RunEvent) => void;

  /** In topological order, which also fixes the order of cancellations. */
  readonly #nodes = new Map<string, TaskNode>();
  readonly #readyQueue = new ReadyQueue();
  readonly #results = new Map<string, TaskResult>();
  readonly #settledOrder: string[] = [];
  readonly #abortController = new AbortController();
  readonly #finished: Promise<void>;
  #finish: () => void = () => {};
  #activeCount = 0;

  constructor({ tasks, concurrency, failureMode, emit }: TaskGraphRunOptions) {
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#emit = emit;
    this.#finished = new Promise((resolve) => {
      this.#finish = resolve;
    });

    const tasksById = new Map(tasks.map((task) => [task.id, task]));
    for (const taskId of topologicalSort(tasks)) {
      const task = tasksById.get(taskId)!;
      const deps = task.deps ?? [];
      const node: TaskNode = { task, dependents: [], unmetDepCount: deps.length, started: false };
      this.#nodes.set(taskId, node);

      for (const depId of deps) {
        this.#nodes.get(depId)!.dependents.push(node);
      }
      if (deps.length === 0) {
        this.#readyQueue.push(taskId);
      }
    }
  }

  async execute(externalSignals: readonly AbortSignal[]): Promise<RunSummary> {
    const abortFromExternalSignal = (event: Event): void => {
      this.#abort((event.target as AbortSignal).reason);
    };
    for (const signal of externalSignals) {
      signal.addEventListener('abort', abortFromExternalSignal);
    }

    try {
      const abortedSignal = externalSignals.find((signal) => signal.aborted);
      if (abortedSignal !== undefined) {
        this.#abort(abortedSignal.reason);
      }

      this.#startReadyTasks();
      await this.#finished;
    } finally {
      for (const signal of externalSignals) {
        signal.removeEventListener('abort', abortFromExternalSignal);
      }
    }

    return {
      succeeded: [...this.#results.values()].every((result) => result.status === 'succeeded'),
      results: this.#results,
      order: this.#settledOrder,
    };
  }

  get #aborted(): boolean {
    return this.#abortController.signal.aborted;
  }

  #startReadyTasks(): void {
    while (!this.#aborted && this.#activeCount < this.#concurrency && this.#readyQueue.size > 0) {
      const node = this.#nodes.get(this.#readyQueue.pop()!)!;
      node.started = true;
      this.#activeCount += 1;
      void this.#runTask(node);
    }

    // With nothing active, no remaining task can become ready.
    if (this.#activeCount === 0) {
      this.#finish();
    }
  }

  /** Holds one concurrency slot from the first attempt until the task settles. */
  async #runTask(node: TaskNode): Promise<void> {
    const result = await this.#runAttempts(node.task);

    if (result.status === 'succeeded') {
      this.#completeSucceededTask(node, result);
    } else if (result.status === 'failed') {
      this.#completeFailedTask(node, result);
    } else {
      this.#recordResult(result);
      this.#emitCompletions([result]);
    }

    this.#activeCount -= 1;
    this.#startReadyTasks();
  }

  async #runAttempts(task: TaskDefinition): Promise<TaskResult> {
    const { id, retry } = task;
    const maxRetries = retry?.maxRetries ?? 0;
    const signal = this.#abortController.signal;

    for (let attempt = 1; ; attempt += 1) {
      this.#emit({ type: 'task:start', taskId: id, attempt });

      try {
        const value = await task.run({
          taskId: id,
          attempt,
          signal,
          results: this.#collectDepValues(task),
        });
        return { id, status: 'succeeded', attempts: attempt, value };
      } catch (error) {
        if (signal.aborted) {
          return { id, status: 'cancelled', attempts: attempt };
        }
        if (attempt > maxRetries) {
          return { id, status: 'failed', attempts: attempt, error };
        }
        this.#emit({ type: 'task:retry', taskId: id, attempt, error });
      }

      await waitForRetryDelay(retry?.delayMs ?? 0, signal);
      if (signal.aborted) {
        return { id, status: 'cancelled', attempts: attempt };
      }
    }
  }

  #collectDepValues(task: TaskDefinition): ReadonlyMap<string, unknown> {
    const depValues = new Map<string, unknown>();
    for (const depId of task.deps ?? []) {
      depValues.set(depId, this.#results.get(depId)!.value);
    }
    return depValues;
  }

  #completeSucceededTask(node: TaskNode, result: TaskResult): void {
    this.#recordResult(result);
    for (const dependent of node.dependents) {
      dependent.unmetDepCount -= 1;
      if (dependent.unmetDepCount === 0) {
        this.#readyQueue.push(dependent.task.id);
      }
    }

    this.#emitCompletions([result]);
  }

  #completeFailedTask(node: TaskNode, result: TaskResult): void {
    this.#recordResult(result);

    if (this.#failureMode === 'fail-fast') {
      const cancelledResults = this.#cancelUnstartedTasks();
      this.#abortController.abort();
      this.#emitCompletions([result, ...cancelledResults]);
    } else {
      const skippedResults = this.#skipDependents(node);
      this.#emitCompletions([result, ...skippedResults]);
    }
  }

  #abort(reason: unknown): void {
    if (this.#aborted) {
      return;
    }

    const cancelledResults = this.#cancelUnstartedTasks();
    this.#abortController.abort(reason);
    this.#emitCompletions(cancelledResults);
  }

  #cancelUnstartedTasks(): TaskResult[] {
    const cancelledResults: TaskResult[] = [];
    for (const [id, node] of this.#nodes) {
      if (!node.started && !this.#results.has(id)) {
        const result: TaskResult = { id, status: 'cancelled', attempts: 0 };
        this.#recordResult(result);
        cancelledResults.push(result);
      }
    }
    return cancelledResults;
  }

  /** Skips every direct and transitive dependent that is not settled yet. */
  #skipDependents(failedNode: TaskNode): TaskResult[] {
    const skippedResults: TaskResult[] = [];
    const nodesToExpand = [failedNode];

    for (const node of nodesToExpand) {
      for (const dependent of node.dependents) {
        const { id } = dependent.task;
        if (this.#results.has(id)) {
          continue;
        }
        const result: TaskResult = { id, status: 'skipped', attempts: 0 };
        this.#recordResult(result);
        skippedResults.push(result);
        nodesToExpand.push(dependent);
      }
    }
    return skippedResults;
  }

  #recordResult(result: TaskResult): void {
    this.#results.set(result.id, result);
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.#settledOrder.push(result.id);
    }
  }

  #emitCompletions(results: readonly TaskResult[]): void {
    for (const { id, status, attempts } of results) {
      this.#emit({ type: 'task:complete', taskId: id, status, attempts });
    }
  }
}
