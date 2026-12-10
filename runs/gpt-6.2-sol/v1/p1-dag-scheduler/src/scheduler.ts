import { InvalidConfigError } from './errors.ts';
import {
  buildDependencyIndex,
  releaseDependents,
  validateGraph,
  validateTaskRegistration,
} from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from './types.ts';

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly subscriptions = new Set<{ listener: (event: RunEvent) => void }>();
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal?: AbortSignal;

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Concurrency must be a positive integer or Infinity');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Unknown failure mode');
    }
    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskRegistration(task, this.tasks);
    const { id, deps, retry, run } = task;
    this.tasks.set(id, {
      id,
      deps: [...new Set(deps)],
      retry: retry && { maxRetries: retry.maxRetries, delayMs: retry.delayMs },
      run: run.bind(task),
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();
    const signals: AbortSignal[] = [];
    if (this.signal) signals.push(this.signal);
    if (signal) signals.push(signal);

    const run = new SchedulerRun(
      new Map(this.tasks),
      this.concurrency,
      this.failureMode,
      signals,
      (event) => {
        for (const { listener } of [...this.subscriptions]) {
          try {
            listener(event);
          } catch {
            // A listener throwing must not interrupt task execution or completion.
          }
        }
      },
    );
    return run.execute();
  }
}

class SchedulerRun {
  private readonly tasks: ReadonlyMap<string, TaskDefinition>;
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly emit: (event: RunEvent) => void;
  private readonly controller = new AbortController();
  private readonly signal: AbortSignal;
  private readonly pending: Set<string>;
  private readonly graph: ReturnType<typeof buildDependencyIndex>;
  private readonly results = new Map<string, TaskResult>();
  private readonly order: string[] = [];
  private readonly completion = Promise.withResolvers<RunSummary>();
  private active = 0;
  private succeeded = true;
  private readonly onAbort = () => queueMicrotask(() => this.dispatch());

  constructor(
    tasks: ReadonlyMap<string, TaskDefinition>,
    concurrency: number,
    failureMode: FailureMode,
    signals: readonly AbortSignal[],
    emit: (event: RunEvent) => void,
  ) {
    this.tasks = tasks;
    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.emit = emit;
    this.signal = AbortSignal.any([this.controller.signal, ...signals]);
    this.pending = new Set(tasks.keys());
    this.graph = buildDependencyIndex([...tasks.values()]);
  }

  execute(): Promise<RunSummary> {
    this.signal.addEventListener('abort', this.onAbort, { once: true });
    this.dispatch();
    return this.completion.promise;
  }

  private dispatch(): void {
    const { ready } = this.graph;
    while (!this.signal.aborted && this.active < this.concurrency && ready.size > 0) {
      const id = ready.pop();
      if (!this.pending.delete(id)) continue;

      this.active++;
      void this.executeTask(this.tasks.get(id)!);
    }

    if (this.signal.aborted) {
      for (const id of this.pending) {
        this.pending.delete(id);
        this.record({ id, status: 'cancelled', attempts: 0 });
      }
    }

    if (this.results.size === this.tasks.size) {
      this.signal.removeEventListener('abort', this.onAbort);
      this.completion.resolve({
        succeeded: this.succeeded,
        results: this.results,
        order: this.order,
      });
    }
  }

  private async executeTask(task: TaskDefinition): Promise<void> {
    const { id, deps = [], retry } = task;
    const dependencyResults = deps.map((dependency) =>
      [dependency, this.results.get(dependency)!.value] as const,
    );
    const maxRetries = retry?.maxRetries ?? 0;
    let attempts = 0;
    let result: TaskResult;
    while (true) {
      const context: TaskContext = {
        taskId: id,
        attempt: ++attempts,
        signal: this.signal,
        results: new Map(dependencyResults),
      };
      this.emit({ type: 'task:start', taskId: id, attempt: attempts });
      try {
        const value = await invokeTask(task, context);
        result = { id, status: 'succeeded', attempts, value };
        break;
      } catch (error) {
        if (this.signal.aborted) {
          result = { id, status: 'cancelled', attempts };
          break;
        }
        if (attempts > maxRetries) {
          result = { id, status: 'failed', attempts, error };
          break;
        }
        this.emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
        await waitForRetry(retry?.delayMs ?? 0, this.signal);
        if (this.signal.aborted) {
          result = { id, status: 'cancelled', attempts };
          break;
        }
      }
    }

    this.active--;
    if (result.status === 'failed' && this.failureMode === 'fail-fast') {
      this.controller.abort();
    }
    this.record(result);

    if (result.status === 'succeeded') {
      const { dependents, remaining, ready } = this.graph;
      releaseDependents(id, dependents, remaining, ready);
    } else if (result.status === 'failed' && this.failureMode === 'continue-on-error') {
      this.skipDependents(id);
    }
    this.dispatch();
  }

  private skipDependents(failedId: string): void {
    const skipped = [failedId];
    for (const id of skipped) {
      for (const dependent of this.graph.dependents.get(id) ?? []) {
        if (this.pending.delete(dependent)) {
          skipped.push(dependent);
          this.record({ id: dependent, status: 'skipped', attempts: 0 });
        }
      }
    }
  }

  private record(result: TaskResult): void {
    const { id, status, attempts } = result;
    this.results.set(id, result);
    if (status === 'succeeded' || status === 'failed') this.order.push(id);
    if (status !== 'succeeded') this.succeeded = false;
    this.emit({ type: 'task:complete', taskId: id, status, attempts });
  }
}

function invokeTask(task: TaskDefinition, context: TaskContext): Promise<unknown> {
  try {
    return Promise.resolve(task.run(context));
  } catch (error) {
    return Promise.reject(error);
  }
}

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();

  return new Promise((resolve) => {
    const deadline = performance.now() + delayMs;
    let timer: ReturnType<typeof setTimeout>;

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(remaining: number) {
      // Node clamps delays above the maximum signed 32-bit integer to 1 ms.
      timer = setTimeout(() => {
        const remaining = deadline - performance.now();
        if (remaining > 0) schedule(remaining);
        else finish();
      }, Math.min(Math.ceil(remaining), 2_147_483_647));
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule(delayMs);
  });
}
