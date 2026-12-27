import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { validateGraph, validateTaskFields } from './graph.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from './types.ts';

// Longest delay setTimeout supports; longer waits are split into several timers.
const MAX_TIMER_DELAY_MS = 2_147_483_647;

interface EventSubscription {
  readonly listener: (event: RunEvent) => void;
}

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly constructorSignal: AbortSignal | undefined;
  private readonly taskById = new Map<string, TaskDefinition>();
  private readonly eventSubscriptions = new Set<EventSubscription>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', "failureMode must be 'fail-fast' or 'continue-on-error'");
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.constructorSignal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskFields(task);
    if (this.taskById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    // Store a copy so later changes to the caller's object do not affect the schedule.
    this.taskById.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps ?? [])],
      ...(task.retry && { retry: { ...task.retry } }),
      run: (ctx) => task.run(ctx),
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription: EventSubscription = { listener };
    this.eventSubscriptions.add(subscription);

    return () => {
      this.eventSubscriptions.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.taskById.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const dagRun = new DagRun(new Map(this.taskById), this.concurrency, this.failureMode, (event) =>
      this.emitEvent(event),
    );
    const externalSignals = [this.constructorSignal, signal].filter((candidate) => candidate !== undefined);
    return dagRun.execute(externalSignals);
  }

  private emitEvent(event: RunEvent): void {
    for (const { listener } of [...this.eventSubscriptions]) {
      try {
        listener(event);
      } catch {
        // A failing observer must not change the outcome of the run.
      }
    }
  }
}

// Mutable state of a single run() call.
class DagRun {
  private readonly taskById: ReadonlyMap<string, TaskDefinition>;
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly emitEvent: (event: RunEvent) => void;

  private readonly dependentIdsByTaskId = new Map<string, string[]>();
  private readonly remainingDepCountByTaskId = new Map<string, number>();
  private readonly readyTaskIdQueue = new TaskIdQueue();
  private readonly startedTaskIds = new Set<string>();
  private readonly resultByTaskId = new Map<string, TaskResult>();
  private readonly settledTaskIds: string[] = [];
  private readonly abortController = new AbortController();
  // Kept here instead of as signal listeners, whose registration cost grows with their number.
  private readonly delayCancellers = new Set<() => void>();
  private runningTaskCount = 0;
  private resolveAllSettled: () => void = () => {};

  constructor(
    taskById: ReadonlyMap<string, TaskDefinition>,
    concurrency: number,
    failureMode: FailureMode,
    emitEvent: (event: RunEvent) => void,
  ) {
    this.taskById = taskById;
    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.emitEvent = emitEvent;
  }

  async execute(externalSignals: readonly AbortSignal[]): Promise<RunSummary> {
    const allSettled = new Promise<void>((resolve) => {
      this.resolveAllSettled = resolve;
    });
    this.indexDependencies();

    const abortRun = (): void => this.abortRun();
    for (const externalSignal of externalSignals) {
      externalSignal.addEventListener('abort', abortRun);
    }
    if (externalSignals.some((externalSignal) => externalSignal.aborted)) {
      this.abortRun();
    }

    this.startReadyTasks();
    this.resolveIfAllSettled();
    await allSettled;

    for (const externalSignal of externalSignals) {
      externalSignal.removeEventListener('abort', abortRun);
    }
    return {
      succeeded: [...this.resultByTaskId.values()].every((result) => result.status === 'succeeded'),
      results: this.resultByTaskId,
      order: this.settledTaskIds,
    };
  }

  private indexDependencies(): void {
    for (const { id, deps = [] } of this.taskById.values()) {
      this.remainingDepCountByTaskId.set(id, deps.length);
      if (deps.length === 0) {
        this.readyTaskIdQueue.push(id);
      }

      for (const depId of deps) {
        const dependentIds = this.dependentIdsByTaskId.get(depId);
        if (dependentIds) {
          dependentIds.push(id);
        } else {
          this.dependentIdsByTaskId.set(depId, [id]);
        }
      }
    }
  }

  private startReadyTasks(): void {
    while (
      !this.abortController.signal.aborted &&
      this.runningTaskCount < this.concurrency &&
      this.readyTaskIdQueue.size > 0
    ) {
      const task = this.taskById.get(this.readyTaskIdQueue.pop()!)!;
      this.runningTaskCount += 1;
      this.startedTaskIds.add(task.id);
      void this.executeTask(task);
    }
  }

  private async executeTask(task: TaskDefinition): Promise<void> {
    const { signal } = this.abortController;
    const maxRetries = task.retry?.maxRetries ?? 0;

    for (let attempt = 1; ; attempt += 1) {
      this.emitEvent({ type: 'task:start', taskId: task.id, attempt });

      try {
        const context = this.buildTaskContext(task, attempt);
        // The executor turns a synchronous throw into a rejection, so settling never recurses.
        const taskValue = await new Promise((resolve) => resolve(task.run(context)));
        this.completeSucceededTask(task.id, attempt, taskValue);
        break;
      } catch (error) {
        if (!signal.aborted && attempt <= maxRetries) {
          this.emitEvent({ type: 'task:retry', taskId: task.id, attempt, error });
          await this.waitRetryDelay(task.retry?.delayMs ?? 0);
          if (!signal.aborted) {
            continue;
          }
        }

        if (signal.aborted) {
          this.settleTask({ id: task.id, status: 'cancelled', attempts: attempt, error });
        } else {
          this.completeFailedTask(task.id, attempt, error);
        }
        break;
      }
    }

    this.runningTaskCount -= 1;
    this.startReadyTasks();
    this.resolveIfAllSettled();
  }

  private buildTaskContext(task: TaskDefinition, attempt: number): TaskContext {
    const depValueById = new Map<string, unknown>();
    for (const depId of task.deps ?? []) {
      depValueById.set(depId, this.resultByTaskId.get(depId)?.value);
    }

    return { taskId: task.id, attempt, signal: this.abortController.signal, results: depValueById };
  }

  private async waitRetryDelay(delayMs: number): Promise<void> {
    const { signal } = this.abortController;
    let remainingDelayMs = delayMs;

    do {
      if (signal.aborted) {
        return;
      }

      const timerDelayMs = Math.min(remainingDelayMs, MAX_TIMER_DELAY_MS);
      await new Promise<void>((resolve) => {
        const finishDelay = (): void => {
          clearTimeout(timer);
          this.delayCancellers.delete(finishDelay);
          resolve();
        };
        const timer = setTimeout(finishDelay, timerDelayMs);
        this.delayCancellers.add(finishDelay);
      });
      remainingDelayMs -= timerDelayMs;
    } while (remainingDelayMs > 0);
  }

  private completeSucceededTask(taskId: string, attempts: number, taskValue: unknown): void {
    this.settleTask({ id: taskId, status: 'succeeded', attempts, value: taskValue });

    for (const dependentId of this.dependentIdsByTaskId.get(taskId) ?? []) {
      const remainingDepCount = this.remainingDepCountByTaskId.get(dependentId)! - 1;
      this.remainingDepCountByTaskId.set(dependentId, remainingDepCount);
      if (remainingDepCount === 0 && !this.resultByTaskId.has(dependentId)) {
        this.readyTaskIdQueue.push(dependentId);
      }
    }
  }

  private completeFailedTask(taskId: string, attempts: number, error: unknown): void {
    this.settleTask({ id: taskId, status: 'failed', attempts, error });

    if (this.failureMode === 'fail-fast') {
      this.abortRun();
    } else {
      this.skipAllDependents(taskId);
    }
  }

  private skipAllDependents(failedTaskId: string): void {
    const unvisitedTaskIds = [failedTaskId];

    while (unvisitedTaskIds.length > 0) {
      const taskId = unvisitedTaskIds.pop()!;
      for (const dependentId of this.dependentIdsByTaskId.get(taskId) ?? []) {
        if (!this.resultByTaskId.has(dependentId)) {
          this.settleTask({ id: dependentId, status: 'skipped', attempts: 0 });
          unvisitedTaskIds.push(dependentId);
        }
      }
    }
  }

  private abortRun(): void {
    if (this.abortController.signal.aborted) {
      return;
    }
    this.abortController.abort();

    for (const cancelDelay of [...this.delayCancellers]) {
      cancelDelay();
    }

    for (const taskId of this.taskById.keys()) {
      if (!this.startedTaskIds.has(taskId) && !this.resultByTaskId.has(taskId)) {
        this.settleTask({ id: taskId, status: 'cancelled', attempts: 0 });
      }
    }
  }

  private settleTask(result: TaskResult): void {
    // An event listener may abort the run while dependents are being settled.
    if (this.resultByTaskId.has(result.id)) {
      return;
    }

    this.resultByTaskId.set(result.id, result);
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.settledTaskIds.push(result.id);
    }
    this.emitEvent({
      type: 'task:complete',
      taskId: result.id,
      status: result.status,
      attempts: result.attempts,
    });
  }

  private resolveIfAllSettled(): void {
    if (this.runningTaskCount === 0 && this.resultByTaskId.size === this.taskById.size) {
      this.resolveAllSettled();
    }
  }
}
