import { compareIds, insertSorted } from './graph.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

export interface TaskRunConfig {
  /** Validated tasks keyed by id; each task's deps are already deduplicated. */
  readonly tasks: ReadonlyMap<string, TaskDefinition>;
  /** All task ids in deterministic topological order. */
  readonly order: readonly string[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  /** External signals; the run aborts as soon as any of them aborts. */
  readonly signals: readonly AbortSignal[];
  readonly emit: (event: RunEvent) => void;
}

/** Executes one run of a validated task graph with fresh runtime state. */
export class TaskRun {
  private readonly config: TaskRunConfig;
  private readonly controller = new AbortController();
  private readonly results = new Map<string, TaskResult>();
  private readonly settledOrder: string[] = [];
  private readonly dependents = new Map<string, string[]>();
  private readonly remainingDeps = new Map<string, number>();
  /** Unstarted, unsettled task ids in topological order. */
  private readonly pending: Set<string>;
  /** Pending task ids whose deps all succeeded, sorted by id. */
  private readonly ready: string[] = [];
  private running = 0;
  private resolve: ((summary: RunSummary) => void) | undefined;
  private readonly forwardAbort = (): void => {
    this.controller.abort();
  };

  constructor(config: TaskRunConfig) {
    this.config = config;
    this.pending = new Set(config.order);

    for (const id of config.order) {
      this.dependents.set(id, []);
    }
    for (const id of config.order) {
      const deps = config.tasks.get(id)?.deps ?? [];
      this.remainingDeps.set(id, deps.length);
      for (const depId of deps) {
        this.dependents.get(depId)?.push(id);
      }
      if (deps.length === 0) {
        this.ready.push(id);
      }
    }
    this.ready.sort(compareIds);
  }

  start(): Promise<RunSummary> {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.controller.signal.addEventListener('abort', () => this.cancelPending(), { once: true });

      for (const signal of this.config.signals) {
        if (signal.aborted) {
          this.controller.abort();
          break;
        }
        signal.addEventListener('abort', this.forwardAbort, { once: true });
      }

      this.dispatch();
      this.finishIfDone();
    });
  }

  private dispatch(): void {
    while (!this.controller.signal.aborted && this.running < this.config.concurrency && this.ready.length > 0) {
      const id = this.ready.shift() as string;
      this.pending.delete(id);
      this.running++;
      void this.execute(id);
    }
  }

  private async execute(id: string): Promise<void> {
    const task = this.config.tasks.get(id) as TaskDefinition;
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;
    const signal = this.controller.signal;
    const results = new Map((task.deps ?? []).map((depId) => [depId, this.results.get(depId)?.value]));

    for (let attempt = 1; ; attempt++) {
      this.config.emit({ type: 'task:start', taskId: id, attempt });
      try {
        const value = await invokeAsync(() => task.run({ taskId: id, attempt, signal, results }));
        this.complete({ id, status: 'succeeded', attempts: attempt, value });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.complete({ id, status: 'cancelled', attempts: attempt, error });
          return;
        }
        if (attempt > maxRetries) {
          this.complete({ id, status: 'failed', attempts: attempt, error });
          return;
        }

        this.config.emit({ type: 'task:retry', taskId: id, attempt, error });
        const waited = await waitUnlessAborted(delayMs, signal);
        if (!waited) {
          this.complete({ id, status: 'cancelled', attempts: attempt, error });
          return;
        }
      }
    }
  }

  /** Settles a task that was running and reacts to its outcome. */
  private complete(result: TaskResult): void {
    this.running--;
    this.record(result);

    if (result.status === 'succeeded') {
      this.releaseDependents(result.id);
    } else if (result.status === 'failed') {
      if (this.config.failureMode === 'fail-fast') {
        this.controller.abort();
      } else {
        this.skipDependents(result.id);
      }
    }

    this.dispatch();
    this.finishIfDone();
  }

  private record(result: TaskResult): void {
    this.results.set(result.id, result);
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.settledOrder.push(result.id);
    }
    this.config.emit({ type: 'task:complete', taskId: result.id, status: result.status, attempts: result.attempts });
  }

  private releaseDependents(id: string): void {
    for (const dependentId of this.dependents.get(id) ?? []) {
      const remaining = (this.remainingDeps.get(dependentId) ?? 0) - 1;
      this.remainingDeps.set(dependentId, remaining);
      if (remaining === 0 && this.pending.has(dependentId)) {
        insertSorted(this.ready, dependentId);
      }
    }
  }

  private skipDependents(failedId: string): void {
    const doomed = new Set<string>();
    const queue = [failedId];
    while (queue.length > 0) {
      for (const dependentId of this.dependents.get(queue.shift() as string) ?? []) {
        if (!doomed.has(dependentId)) {
          doomed.add(dependentId);
          queue.push(dependentId);
        }
      }
    }

    for (const id of this.pending) {
      if (doomed.has(id)) {
        this.pending.delete(id);
        this.record({ id, status: 'skipped', attempts: 0 });
      }
    }
  }

  private cancelPending(): void {
    const ids = [...this.pending];
    this.pending.clear();
    this.ready.length = 0;

    for (const id of ids) {
      this.record({ id, status: 'cancelled', attempts: 0 });
    }
  }

  private finishIfDone(): void {
    if (this.resolve === undefined || this.results.size < this.config.order.length) {
      return;
    }

    for (const signal of this.config.signals) {
      signal.removeEventListener('abort', this.forwardAbort);
    }

    const resolve = this.resolve;
    this.resolve = undefined;
    const succeeded = [...this.results.values()].every((result) => result.status === 'succeeded');
    resolve({ succeeded, results: this.results, order: this.settledOrder });
  }
}

/**
 * Calls `fn` synchronously but always reports its outcome asynchronously, so a task that throws
 * synchronously cannot settle in the middle of a dispatch batch.
 */
async function invokeAsync<T>(fn: () => Promise<T> | T): Promise<T> {
  return fn();
}

/** Resolves true after `ms`, or false as soon as `signal` aborts. */
function waitUnlessAborted(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }
  if (ms === 0) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
