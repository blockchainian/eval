import { waitForDelayOrAbort } from './abortable-delay.ts';
import { ReadyQueue } from './ready-queue.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  TaskContext,
  TaskDefinition,
  TaskResult,
  TaskStatus,
} from './types.ts';

export interface DagRunOptions {
  /** A validated graph whose tasks each list a dependency at most once. */
  readonly tasks: readonly TaskDefinition[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly externalSignals: readonly AbortSignal[];
  /** Must not throw. */
  readonly emitEvent: (event: RunEvent) => void;
}

interface TaskState {
  readonly definition: TaskDefinition;
  readonly dependents: TaskState[];
  unmetDependencyCount: number;
  status: TaskStatus;
  attempts: number;
  result: TaskResult | undefined;
}

/**
 * Runtime state of a single scheduler run.
 *
 * Event listeners, abort listeners and task functions may abort the run synchronously,
 * so every transition updates all affected state before it calls any of them.
 */
export class DagRun {
  readonly #options: DagRunOptions;
  readonly #taskStates = new Map<string, TaskState>();
  readonly #readyQueue = new ReadyQueue();
  readonly #abortController = new AbortController();
  readonly #settledOrder: string[] = [];
  readonly #allTasksSettled: Promise<void>;
  #resolveAllTasksSettled!: () => void;
  #runningCount = 0;
  #unsettledCount: number;

  constructor(options: DagRunOptions) {
    this.#options = options;
    this.#unsettledCount = options.tasks.length;
    this.#allTasksSettled = new Promise((resolve) => {
      this.#resolveAllTasksSettled = resolve;
    });

    this.#initializeTaskStates();
  }

  async execute(): Promise<RunSummary> {
    if (this.#unsettledCount === 0) {
      return this.#createSummary();
    }

    const { externalSignals } = this.#options;
    const handleExternalAbort = (event: Event): void => {
      this.#abortFromOutside((event.target as AbortSignal).reason);
    };

    for (const externalSignal of externalSignals) {
      externalSignal.addEventListener('abort', handleExternalAbort);
    }

    try {
      const abortedSignal = externalSignals.find((externalSignal) => externalSignal.aborted);

      if (abortedSignal !== undefined) {
        this.#abortFromOutside(abortedSignal.reason);
      }

      this.#startReadyTasks();
      await this.#allTasksSettled;
    } finally {
      for (const externalSignal of externalSignals) {
        externalSignal.removeEventListener('abort', handleExternalAbort);
      }
    }

    return this.#createSummary();
  }

  #initializeTaskStates(): void {
    const { tasks } = this.#options;

    for (const definition of tasks) {
      this.#taskStates.set(definition.id, {
        definition,
        dependents: [],
        unmetDependencyCount: definition.deps?.length ?? 0,
        status: 'pending',
        attempts: 0,
        result: undefined,
      });
    }

    for (const taskState of this.#taskStates.values()) {
      for (const dependencyId of taskState.definition.deps ?? []) {
        this.#taskStates.get(dependencyId)!.dependents.push(taskState);
      }

      if (taskState.unmetDependencyCount === 0) {
        this.#readyQueue.push(taskState.definition.id);
      }
    }
  }

  // Execution

  #startReadyTasks(): void {
    const { signal } = this.#abortController;

    while (
      !signal.aborted &&
      this.#runningCount < this.#options.concurrency &&
      this.#readyQueue.size > 0
    ) {
      const taskState = this.#taskStates.get(this.#readyQueue.pop()!)!;
      taskState.status = 'running';
      this.#runningCount += 1;
      void this.#runTask(taskState);
    }
  }

  async #runTask(taskState: TaskState): Promise<void> {
    const { definition } = taskState;

    while (true) {
      taskState.attempts += 1;
      this.#options.emitEvent({
        type: 'task:start',
        taskId: definition.id,
        attempt: taskState.attempts,
      });

      let taskValue: unknown;

      try {
        taskValue = await definition.run(this.#createTaskContext(taskState));
      } catch (error) {
        const shouldRetry = await this.#handleFailedAttempt(taskState, error);

        if (shouldRetry) {
          continue;
        }

        return;
      }

      this.#succeedTask(taskState, taskValue);
      return;
    }
  }

  /** Settles the task, or waits out the retry delay and returns true if it should run again. */
  async #handleFailedAttempt(taskState: TaskState, error: unknown): Promise<boolean> {
    const { id, retry } = taskState.definition;
    const { signal } = this.#abortController;

    if (signal.aborted) {
      this.#cancelRunningTask(taskState, error);
      return false;
    }

    if (taskState.attempts > (retry?.maxRetries ?? 0)) {
      this.#failTask(taskState, error);
      return false;
    }

    this.#options.emitEvent({ type: 'task:retry', taskId: id, attempt: taskState.attempts, error });
    await waitForDelayOrAbort(retry?.delayMs ?? 0, signal);

    if (signal.aborted) {
      this.#cancelRunningTask(taskState, error);
      return false;
    }

    return true;
  }

  #createTaskContext(taskState: TaskState): TaskContext {
    const { id, deps = [] } = taskState.definition;
    const dependencyValues = new Map<string, unknown>();

    for (const dependencyId of deps) {
      dependencyValues.set(dependencyId, this.#taskStates.get(dependencyId)!.result!.value);
    }

    return {
      taskId: id,
      attempt: taskState.attempts,
      signal: this.#abortController.signal,
      results: dependencyValues,
    };
  }

  // Transitions

  #succeedTask(taskState: TaskState, taskValue: unknown): void {
    const { id } = taskState.definition;
    const { attempts } = taskState;
    this.#settleTask(taskState, { id, status: 'succeeded', attempts, value: taskValue });

    for (const dependent of taskState.dependents) {
      dependent.unmetDependencyCount -= 1;

      if (dependent.unmetDependencyCount === 0 && dependent.status === 'pending') {
        this.#readyQueue.push(dependent.definition.id);
      }
    }

    this.#emitCompletion(taskState);
    this.#startReadyTasks();
  }

  #failTask(taskState: TaskState, error: unknown): void {
    const { id } = taskState.definition;
    const { attempts } = taskState;
    this.#settleTask(taskState, { id, status: 'failed', attempts, error });

    if (this.#options.failureMode === 'fail-fast') {
      const cancelledTasks = this.#cancelPendingTasks();
      this.#abortController.abort(error);
      this.#emitCompletion(taskState);
      this.#emitCompletions(cancelledTasks);
      return;
    }

    const skippedTasks = this.#skipDependents(taskState);
    this.#emitCompletion(taskState);
    this.#emitCompletions(skippedTasks);
    this.#startReadyTasks();
  }

  #cancelRunningTask(taskState: TaskState, error: unknown): void {
    const { id } = taskState.definition;
    const { attempts } = taskState;
    this.#settleTask(taskState, { id, status: 'cancelled', attempts, error });
    this.#emitCompletion(taskState);
  }

  #abortFromOutside(reason: unknown): void {
    if (this.#abortController.signal.aborted) {
      return;
    }

    const cancelledTasks = this.#cancelPendingTasks();
    this.#abortController.abort(reason);
    this.#emitCompletions(cancelledTasks);
  }

  #cancelPendingTasks(): TaskState[] {
    const cancelledTasks: TaskState[] = [];

    for (const taskState of this.#taskStates.values()) {
      if (taskState.status === 'pending') {
        const { id } = taskState.definition;
        this.#settleTask(taskState, { id, status: 'cancelled', attempts: 0 });
        cancelledTasks.push(taskState);
      }
    }

    return cancelledTasks;
  }

  #skipDependents(failedTask: TaskState): TaskState[] {
    const skippedTasks: TaskState[] = [];
    const tasksToExpand = [failedTask];

    while (tasksToExpand.length > 0) {
      const { dependents } = tasksToExpand.pop()!;

      for (const dependent of dependents) {
        if (dependent.status === 'pending') {
          const { id } = dependent.definition;
          this.#settleTask(dependent, { id, status: 'skipped', attempts: 0 });
          skippedTasks.push(dependent);
          tasksToExpand.push(dependent);
        }
      }
    }

    return skippedTasks;
  }

  #settleTask(taskState: TaskState, result: TaskResult): void {
    if (taskState.status === 'running') {
      this.#runningCount -= 1;
    }

    taskState.status = result.status;
    taskState.result = result;
    this.#unsettledCount -= 1;

    if (result.status === 'succeeded' || result.status === 'failed') {
      this.#settledOrder.push(result.id);
    }

    // execute() resumes in a later microtask, after the caller has emitted its events.
    if (this.#unsettledCount === 0) {
      this.#resolveAllTasksSettled();
    }
  }

  // Reporting

  #emitCompletions(taskStates: readonly TaskState[]): void {
    for (const taskState of taskStates) {
      this.#emitCompletion(taskState);
    }
  }

  #emitCompletion(taskState: TaskState): void {
    const { id, status, attempts } = taskState.result!;
    this.#options.emitEvent({ type: 'task:complete', taskId: id, status, attempts });
  }

  #createSummary(): RunSummary {
    const results = new Map<string, TaskResult>();
    let succeeded = true;

    for (const [taskId, taskState] of this.#taskStates) {
      results.set(taskId, taskState.result!);
      succeeded &&= taskState.status === 'succeeded';
    }

    return { succeeded, results, order: this.#settledOrder };
  }
}
