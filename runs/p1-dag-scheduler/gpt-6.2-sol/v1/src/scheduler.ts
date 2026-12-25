import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import { validateRetry, validateTaskId } from './task-validation.ts';
import type {
  FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition, TaskResult,
} from './types.ts';

type EventListener = (event: RunEvent) => void;

interface RunTask {
  readonly definition: TaskDefinition;
  readonly dependents: RunTask[];
  remainingDependencies: number;
  started: boolean;
  attempts: number;
}

const MAX_TIMER_DELAY = 2_147_483_647;

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return Promise.resolve();
  }

  return new Promise(resolve => {
    let remaining = Math.ceil(delayMs);
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function scheduleTimer(): void {
      const duration = Math.min(remaining, MAX_TIMER_DELAY);
      timer = setTimeout(() => {
        remaining -= duration;
        if (remaining > 0) {
          scheduleTimer();
        } else {
          finish();
        }
      }, duration);
    }

    signal.addEventListener('abort', finish, { once: true });
    scheduleTimer();
  });
}

function getTaskPromise(result: unknown): Promise<unknown> | undefined {
  if (result instanceof Promise) {
    return Promise.resolve(result);
  }
  if (result === null || (typeof result !== 'object' && typeof result !== 'function')) {
    return undefined;
  }

  const then = (result as Partial<PromiseLike<unknown>>).then;
  if (typeof then === 'function') {
    return Promise.resolve({
      then(resolve: (value: unknown) => void, reject: (error: unknown) => void) {
        then.call(result, resolve, reject);
      },
    });
  }
  return undefined;
}

class SchedulerRun {
  readonly #tasks = new Map<string, RunTask>();
  readonly #ready = new ReadyQueue();
  readonly #results = new Map<string, TaskResult>();
  readonly #order: string[] = [];
  readonly #controller = new AbortController();
  readonly #signal: AbortSignal;
  readonly #taskSignal: AbortSignal;
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #emit: EventListener;
  readonly #resolve: (summary: RunSummary) => void;
  #active = 0;
  #dispatching = false;
  #succeeded = 0;

  constructor(
    tasks: readonly TaskDefinition[],
    signals: readonly AbortSignal[],
    concurrency: number,
    failureMode: FailureMode,
    emit: EventListener,
    resolve: (summary: RunSummary) => void,
  ) {
    this.#signal = AbortSignal.any([this.#controller.signal, ...signals]);
    // Task listeners must not interfere with the scheduler's abort listeners.
    this.#taskSignal = AbortSignal.any([this.#signal]);
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#emit = emit;
    this.#resolve = resolve;

    for (const definition of tasks) {
      const remainingDependencies = definition.deps?.length ?? 0;
      this.#tasks.set(definition.id, {
        definition, dependents: [], remainingDependencies, started: false, attempts: 0,
      });
      if (remainingDependencies === 0) {
        this.#ready.add(definition.id);
      }
    }
    for (const task of this.#tasks.values()) {
      for (const dependency of task.definition.deps ?? []) {
        this.#tasks.get(dependency)!.dependents.push(task);
      }
    }
  }

  start(): void {
    if (this.#signal.aborted) {
      this.#cancelPending();
    } else {
      this.#signal.addEventListener('abort', this.#onAbort, { once: true });
      this.#dispatch();
    }
  }

  #onAbort = (): void => {
    // Finish the current event before emitting cancellation events.
    queueMicrotask(() => this.#cancelPending());
  };

  #dispatch(): void {
    if (this.#dispatching) {
      return;
    }
    this.#dispatching = true;
    try {
      while (!this.#signal.aborted && this.#active < this.#concurrency) {
        const id = this.#ready.take();
        if (id === undefined) {
          break;
        }
        if (this.#results.has(id)) {
          continue;
        }

        const task = this.#tasks.get(id)!;
        task.started = true;
        this.#active++;
        this.#attempt(task);
      }
    } finally {
      this.#dispatching = false;
    }
    this.#resolveIfComplete();
  }

  #attempt(task: RunTask): void {
    const { id, deps, run } = task.definition;
    const attempt = task.attempts + 1;
    const results = new Map<string, unknown>();
    for (const dependency of deps ?? []) {
      results.set(dependency, this.#results.get(dependency)!.value);
    }

    if (!this.#signal.aborted) {
      this.#emit({ type: 'task:start', taskId: id, attempt });
    }
    if (this.#signal.aborted) {
      this.#settle(task, { id, status: 'cancelled', attempts: task.attempts });
      return;
    }

    task.attempts = attempt;
    let result: unknown;
    let promise: Promise<unknown> | undefined;
    try {
      result = run({ taskId: id, attempt, signal: this.#taskSignal, results });
      promise = getTaskPromise(result);
    } catch (error) {
      this.#handleFailure(task, error);
      return;
    }

    if (promise) {
      void promise.then(
        value => this.#settle(task, { id, status: 'succeeded', attempts: attempt, value }),
        error => this.#handleFailure(task, error),
      );
    } else {
      this.#settle(task, { id, status: 'succeeded', attempts: attempt, value: result });
    }
  }

  #handleFailure(task: RunTask, error: unknown): void {
    const { id, retry } = task.definition;
    const attempts = task.attempts;
    if (this.#signal.aborted) {
      this.#settle(task, { id, status: 'cancelled', attempts });
    } else if (retry && attempts <= retry.maxRetries) {
      this.#emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
      void waitForRetry(retry.delayMs ?? 0, this.#signal).then(() => this.#attempt(task));
    } else {
      this.#settle(task, { id, status: 'failed', attempts, error });
    }
  }

  #settle(task: RunTask, result: TaskResult): void {
    this.#active--;
    this.#results.set(result.id, result);
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.#order.push(result.id);
    }
    if (result.status === 'succeeded') {
      this.#succeeded++;
    }
    if (result.status === 'failed' && this.#failureMode === 'fail-fast') {
      this.#controller.abort();
    }
    this.#emitComplete(result);

    if (!this.#signal.aborted) {
      if (result.status === 'succeeded') {
        for (const dependent of task.dependents) {
          dependent.remainingDependencies--;
          if (dependent.remainingDependencies === 0) {
            this.#ready.add(dependent.definition.id);
          }
        }
      } else if (result.status === 'failed') {
        this.#skipDependents(task);
      }
    }
    this.#dispatch();
  }

  #skipDependents(failedTask: RunTask): void {
    const pending = [...failedTask.dependents];
    while (pending.length > 0 && !this.#signal.aborted) {
      const task = pending.pop()!;
      if (this.#results.has(task.definition.id)) {
        continue;
      }

      this.#completeUnstarted(task, 'skipped');
      for (const dependent of task.dependents) {
        pending.push(dependent);
      }
    }
  }

  #cancelPending(): void {
    for (const [id, task] of this.#tasks) {
      if (!task.started && !this.#results.has(id)) {
        this.#completeUnstarted(task, 'cancelled');
      }
    }
    this.#resolveIfComplete();
  }

  #completeUnstarted(task: RunTask, status: 'skipped' | 'cancelled'): void {
    const result = { id: task.definition.id, status, attempts: 0 };
    this.#results.set(result.id, result);
    this.#emitComplete(result);
  }

  #emitComplete({ id, status, attempts }: TaskResult): void {
    this.#emit({ type: 'task:complete', taskId: id, status, attempts });
  }

  #resolveIfComplete(): void {
    if (this.#results.size === this.#tasks.size) {
      this.#signal.removeEventListener('abort', this.#onAbort);
      this.#resolve({
        succeeded: this.#succeeded === this.#tasks.size,
        results: this.#results,
        order: this.#order,
      });
    }
  }
}

export class DagScheduler {
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #listeners = new Set<{ listener: EventListener }>();
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal?: AbortSignal;

  constructor({ concurrency = Infinity, failureMode = 'fail-fast', signal }: SchedulerOptions = {}) {
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Concurrency must be a positive integer or Infinity');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Invalid scheduler failure mode');
    }
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    const { id } = task;
    validateTaskId(id);
    if (this.#tasks.has(id)) {
      throw new DuplicateTaskError(id);
    }
    const { retry } = task;
    validateRetry(retry);
    const { deps, run } = task;
    this.#tasks.set(id, {
      id,
      deps: deps === undefined ? undefined : [...new Set(deps)],
      retry: retry === undefined ? undefined : { ...retry },
      run: run.bind(task),
    });
    return this;
  }

  onEvent(listener: EventListener): () => void {
    const subscription = { listener };
    this.#listeners.add(subscription);
    return () => {
      this.#listeners.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();
    const tasks = [...this.#tasks.values()];
    const signals = [this.#signal, signal].filter(source => source !== undefined);
    return new Promise(resolve => {
      const run = new SchedulerRun(
        tasks, signals, this.#concurrency, this.#failureMode, this.#emit, resolve,
      );
      run.start();
    });
  }

  #emit = (event: RunEvent): void => {
    // Iterate a snapshot so subscriptions can change during delivery.
    for (const { listener } of [...this.#listeners]) {
      try {
        listener(event);
      } catch {
        // Observers cannot interrupt scheduling or terminal state transitions.
      }
    }
  };
}
