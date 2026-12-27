import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { validateGraph, validateTaskConfig } from './graph.ts';
import { TaskIdHeap } from './task-id-heap.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
} from './types.ts';

// Timers silently fire at once when given a delay above this limit.
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

type RunEventListener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly schedulerSignal: AbortSignal | undefined;
  private readonly tasksById = new Map<string, TaskDefinition>();
  private readonly listenersBySubscriptionId = new Map<symbol, RunEventListener>();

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

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.schedulerSignal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskConfig(task);
    if (this.tasksById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    // Copy the definition so later caller mutations cannot affect a run.
    this.tasksById.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: (ctx) => task.run(ctx),
    });
    return this;
  }

  onEvent(listener: RunEventListener): () => void {
    const subscriptionId = Symbol('subscription');
    this.listenersBySubscriptionId.set(subscriptionId, listener);

    return () => {
      this.listenersBySubscriptionId.delete(subscriptionId);
    };
  }

  validate(): void {
    validateGraph([...this.tasksById.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const externalSignals = [this.schedulerSignal, signal].filter(
      (externalSignal) => externalSignal !== undefined,
    );
    const dagRun = new DagRun({
      tasksById: new Map(this.tasksById),
      concurrency: this.concurrency,
      failureMode: this.failureMode,
      externalSignals,
      emitEvent: (event) => this.emitEvent(event),
    });
    return dagRun.execute();
  }

  private emitEvent(event: RunEvent): void {
    // Iterate over a snapshot because listeners may subscribe or unsubscribe.
    for (const [subscriptionId, listener] of [...this.listenersBySubscriptionId]) {
      if (!this.listenersBySubscriptionId.has(subscriptionId)) {
        continue;
      }

      try {
        listener(event);
      } catch {
        // Listeners only observe a run, so their failures must not affect it.
      }
    }
  }
}

interface DagRunConfig {
  readonly tasksById: ReadonlyMap<string, TaskDefinition>;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly externalSignals: readonly AbortSignal[];
  readonly emitEvent: RunEventListener;
}

/** Runtime state of a single `DagScheduler.run()` call over a validated graph. */
class DagRun {
  private readonly config: DagRunConfig;
  private readonly failFastController = new AbortController();
  private readonly runSignal: AbortSignal;

  private readonly dependentIdsByTaskId = new Map<string, string[]>();
  private readonly remainingDepCountByTaskId = new Map<string, number>();
  private readonly readyTaskIds = new TaskIdHeap();
  private readonly startedTaskIds = new Set<string>();
  private activeTaskCount = 0;

  private readonly resultsByTaskId = new Map<string, TaskResult>();
  private readonly settledTaskOrder: string[] = [];
  private resolveAllSettled: () => void = () => {};

  constructor(config: DagRunConfig) {
    this.config = config;
    this.runSignal = AbortSignal.any([...config.externalSignals, this.failFastController.signal]);

    for (const taskId of config.tasksById.keys()) {
      this.dependentIdsByTaskId.set(taskId, []);
    }
    for (const { id, deps = [] } of config.tasksById.values()) {
      this.remainingDepCountByTaskId.set(id, deps.length);
      for (const depId of deps) {
        this.dependentIdsByTaskId.get(depId)!.push(id);
      }
      if (deps.length === 0) {
        this.readyTaskIds.push(id);
      }
    }
  }

  async execute(): Promise<RunSummary> {
    if (this.config.tasksById.size > 0) {
      await this.settleAllTasks();
    }

    const taskResults = [...this.resultsByTaskId.values()];
    return {
      succeeded: taskResults.every((result) => result.status === 'succeeded'),
      results: this.resultsByTaskId,
      order: this.settledTaskOrder,
    };
  }

  private async settleAllTasks(): Promise<void> {
    const allSettled = new Promise<void>((resolve) => {
      this.resolveAllSettled = resolve;
    });
    const cancelOnAbort = () => this.cancelUnstartedTasks();
    this.runSignal.addEventListener('abort', cancelOnAbort, { once: true });

    if (this.runSignal.aborted) {
      this.cancelUnstartedTasks();
    } else {
      this.startReadyTasks();
    }

    await allSettled;
    this.runSignal.removeEventListener('abort', cancelOnAbort);
  }

  private startReadyTasks(): void {
    // Starting a task runs caller code that may abort, so recheck every time.
    while (
      !this.runSignal.aborted &&
      this.activeTaskCount < this.config.concurrency &&
      this.readyTaskIds.size > 0
    ) {
      const taskId = this.readyTaskIds.pop()!;
      this.startedTaskIds.add(taskId);
      this.activeTaskCount += 1;
      void this.executeTask(this.config.tasksById.get(taskId)!);
    }
  }

  private async executeTask(task: TaskDefinition): Promise<void> {
    const { id, retry } = task;
    const maxRetries = retry?.maxRetries ?? 0;
    let lastError: unknown;

    for (let attempt = 1; ; attempt += 1) {
      this.config.emitEvent({ type: 'task:start', taskId: id, attempt });
      if (this.runSignal.aborted) {
        this.finishTask({ id, status: 'cancelled', attempts: attempt - 1, error: lastError });
        return;
      }

      try {
        const taskValue = await this.invokeTask(task, attempt);
        this.finishTask({ id, status: 'succeeded', attempts: attempt, value: taskValue });
        return;
      } catch (error) {
        lastError = error;
      }

      if (!this.runSignal.aborted) {
        if (attempt > maxRetries) {
          this.finishTask({ id, status: 'failed', attempts: attempt, error: lastError });
          return;
        }

        this.config.emitEvent({ type: 'task:retry', taskId: id, attempt, error: lastError });
        await waitForRetryDelay(retry?.delayMs ?? 0, this.runSignal);
      }

      // The abort may predate the rejection or have arrived during the retry delay.
      if (this.runSignal.aborted) {
        this.finishTask({ id, status: 'cancelled', attempts: attempt, error: lastError });
        return;
      }
    }
  }

  /** Async so that a synchronous throw becomes a rejection and cannot re-enter dispatch. */
  private async invokeTask(task: TaskDefinition, attempt: number): Promise<unknown> {
    return task.run({
      taskId: task.id,
      attempt,
      signal: this.runSignal,
      results: this.collectDependencyValues(task),
    });
  }

  /** Synchronous so that a failure aborts the run before any other task can settle. */
  private finishTask(taskResult: TaskResult): void {
    this.activeTaskCount -= 1;
    this.settleTask(taskResult);

    if (taskResult.status === 'succeeded') {
      this.releaseDependents(taskResult.id);
    } else if (taskResult.status === 'failed') {
      this.handleTaskFailure(taskResult);
    }

    this.startReadyTasks();
  }

  private collectDependencyValues(task: TaskDefinition): Map<string, unknown> {
    const depValuesById = new Map<string, unknown>();
    for (const depId of task.deps ?? []) {
      depValuesById.set(depId, this.resultsByTaskId.get(depId)!.value);
    }
    return depValuesById;
  }

  private settleTask(taskResult: TaskResult): void {
    const { id, status, attempts } = taskResult;
    this.resultsByTaskId.set(id, taskResult);
    if (status === 'succeeded' || status === 'failed') {
      this.settledTaskOrder.push(id);
    }

    this.config.emitEvent({ type: 'task:complete', taskId: id, status, attempts });

    if (this.resultsByTaskId.size === this.config.tasksById.size) {
      this.resolveAllSettled();
    }
  }

  private releaseDependents(taskId: string): void {
    for (const dependentId of this.dependentIdsByTaskId.get(taskId)!) {
      const remainingDepCount = this.remainingDepCountByTaskId.get(dependentId)! - 1;
      this.remainingDepCountByTaskId.set(dependentId, remainingDepCount);
      if (remainingDepCount === 0) {
        this.readyTaskIds.push(dependentId);
      }
    }
  }

  private handleTaskFailure(failedResult: TaskResult): void {
    if (this.config.failureMode === 'fail-fast') {
      this.failFastController.abort(failedResult.error);
    } else {
      this.skipDependents(failedResult.id);
    }
  }

  private skipDependents(failedTaskId: string): void {
    const blockedTaskIds = [failedTaskId];

    // The array grows while it is traversed breadth-first.
    for (const blockedTaskId of blockedTaskIds) {
      for (const dependentId of this.dependentIdsByTaskId.get(blockedTaskId)!) {
        if (!this.resultsByTaskId.has(dependentId)) {
          this.settleTask({ id: dependentId, status: 'skipped', attempts: 0 });
          blockedTaskIds.push(dependentId);
        }
      }
    }
  }

  private cancelUnstartedTasks(): void {
    for (const taskId of this.config.tasksById.keys()) {
      if (!this.startedTaskIds.has(taskId) && !this.resultsByTaskId.has(taskId)) {
        this.settleTask({ id: taskId, status: 'cancelled', attempts: 0 });
      }
    }
  }
}

/**
 * Resolves once the delay has elapsed or the signal aborts, whichever is first.
 * Even a zero delay goes through a timer, so rapid retries cannot starve the event loop.
 */
async function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  let remainingDelayMs = delayMs;

  do {
    const timerDelayMs = Math.min(remainingDelayMs, MAX_TIMER_DELAY_MS);
    await waitForTimer(timerDelayMs, signal);
    remainingDelayMs -= timerDelayMs;
  } while (remainingDelayMs > 0 && !signal.aborted);
}

function waitForTimer(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const finishWait = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finishWait);
      resolve();
    };
    const timer = setTimeout(finishWait, delayMs);
    signal.addEventListener('abort', finishWait, { once: true });
  });
}
