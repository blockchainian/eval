import { compareIds, insertSorted } from './ordering.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

export interface RegisteredTask {
  readonly definition: TaskDefinition;
  /** `definition.deps` without duplicates. */
  readonly deps: readonly string[];
}

export interface ExecutionConfig {
  /** A validated, acyclic graph keyed by task ID in registration order. */
  readonly tasks: ReadonlyMap<string, RegisteredTask>;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signals: readonly (AbortSignal | undefined)[];
  readonly emit: (event: RunEvent) => void;
}

/** Executes one run of a validated graph with its own runtime state. */
export function executeRun(config: ExecutionConfig): Promise<RunSummary> {
  return new Execution(config).start();
}

class Execution {
  private readonly config: ExecutionConfig;
  private readonly controller = new AbortController();
  private readonly results = new Map<string, TaskResult>();
  private readonly values = new Map<string, unknown>();
  private readonly order: string[] = [];
  private readonly unresolved = new Map<string, number>();
  private readonly dependents = new Map<string, string[]>();
  private readonly started = new Set<string>();
  private readonly ready: string[] = [];
  private readonly sortedIds: readonly string[];
  private running = 0;
  private resolveSummary!: (summary: RunSummary) => void;
  private unlinkSignals: () => void = () => {};

  constructor(config: ExecutionConfig) {
    this.config = config;
    this.sortedIds = [...config.tasks.keys()].sort(compareIds);

    for (const [id, { deps }] of config.tasks) {
      this.unresolved.set(id, deps.length);
      if (deps.length === 0) {
        insertSorted(this.ready, id);
      }
      for (const depId of deps) {
        const list = this.dependents.get(depId);
        if (list) {
          list.push(id);
        } else {
          this.dependents.set(depId, [id]);
        }
      }
    }
  }

  start(): Promise<RunSummary> {
    const summary = new Promise<RunSummary>((resolve) => {
      this.resolveSummary = resolve;
    });

    this.controller.signal.addEventListener('abort', () => this.cancelUnstarted(), { once: true });
    this.unlinkSignals = this.linkSignals();
    this.pump();

    return summary;
  }

  private linkSignals(): () => void {
    const abort = (): void => {
      const source = this.config.signals.find((signal) => signal?.aborted);
      this.controller.abort(source?.reason);
    };

    const linked: AbortSignal[] = [];
    for (const signal of this.config.signals) {
      if (signal === undefined) {
        continue;
      }
      if (signal.aborted) {
        abort();
        break;
      }
      signal.addEventListener('abort', abort, { once: true });
      linked.push(signal);
    }

    return () => {
      for (const signal of linked) {
        signal.removeEventListener('abort', abort);
      }
    };
  }

  private pump(): void {
    if (this.controller.signal.aborted) {
      this.cancelUnstarted();
    }

    while (this.running < this.config.concurrency && this.ready.length > 0) {
      this.launch(this.ready.shift() as string);
    }

    if (this.running === 0 && this.results.size === this.config.tasks.size) {
      this.unlinkSignals();
      this.resolveSummary(this.summarize());
    }
  }

  private launch(id: string): void {
    this.started.add(id);
    this.running += 1;

    void this.attempt(this.config.tasks.get(id) as RegisteredTask).then((result) => {
      this.running -= 1;
      this.settle(result);
      this.pump();
    });
  }

  /** Invokes the task, retrying per its policy, and reports how it ended. */
  private async attempt({ definition, deps }: RegisteredTask): Promise<TaskResult> {
    const { id } = definition;
    const maxRetries = definition.retry?.maxRetries ?? 0;
    const delayMs = definition.retry?.delayMs ?? 0;
    const signal = this.controller.signal;
    const results: ReadonlyMap<string, unknown> = new Map(deps.map((depId) => [depId, this.values.get(depId)]));

    for (let attempt = 1; ; attempt += 1) {
      this.config.emit({ type: 'task:start', taskId: id, attempt });

      try {
        const value = await definition.run({ taskId: id, attempt, signal, results });
        return { id, status: 'succeeded', attempts: attempt, value };
      } catch (error) {
        if (signal.aborted) {
          return { id, status: 'cancelled', attempts: attempt, error };
        }
        if (attempt > maxRetries) {
          return { id, status: 'failed', attempts: attempt, error };
        }

        this.config.emit({ type: 'task:retry', taskId: id, attempt, error });

        if (!(await sleep(delayMs, signal))) {
          return { id, status: 'cancelled', attempts: attempt, error };
        }
      }
    }
  }

  private settle(result: TaskResult): void {
    const { id, status, attempts } = result;
    this.results.set(id, result);
    if (status === 'succeeded' || status === 'failed') {
      this.order.push(id);
    }
    this.config.emit({ type: 'task:complete', taskId: id, status, attempts });

    if (status === 'succeeded') {
      this.values.set(id, result.value);
      this.release(id);
    } else if (status === 'failed') {
      if (this.config.failureMode === 'fail-fast') {
        this.controller.abort(result.error);
      } else {
        this.skipDependents(id);
      }
    }
  }

  private release(id: string): void {
    for (const dependent of this.dependents.get(id) ?? []) {
      const remaining = (this.unresolved.get(dependent) as number) - 1;
      this.unresolved.set(dependent, remaining);
      if (remaining === 0) {
        insertSorted(this.ready, dependent);
      }
    }
  }

  private skipDependents(failedId: string): void {
    const reached = new Set<string>();
    const queue = [failedId];
    while (queue.length > 0) {
      for (const dependent of this.dependents.get(queue.shift() as string) ?? []) {
        if (!reached.has(dependent)) {
          reached.add(dependent);
          queue.push(dependent);
        }
      }
    }

    for (const id of this.sortedIds) {
      if (reached.has(id) && !this.results.has(id)) {
        this.settle({ id, status: 'skipped', attempts: 0 });
      }
    }
  }

  private cancelUnstarted(): void {
    this.ready.length = 0;
    for (const id of this.sortedIds) {
      if (!this.started.has(id) && !this.results.has(id)) {
        this.settle({ id, status: 'cancelled', attempts: 0 });
      }
    }
  }

  private summarize(): RunSummary {
    const results = new Map<string, TaskResult>();
    for (const id of this.config.tasks.keys()) {
      results.set(id, this.results.get(id) as TaskResult);
    }

    return {
      succeeded: [...results.values()].every((result) => result.status === 'succeeded'),
      results,
      order: [...this.order],
    };
  }
}

/** Resolves `true` after `ms`, or `false` as soon as `signal` aborts. */
function sleep(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }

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
