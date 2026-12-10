import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { assertValidRetry, assertValidTaskId, topologicalSort, validateGraph } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
  TaskStatus,
  TerminalTaskStatus,
} from './types.ts';

type Listener = (event: RunEvent) => void;

interface Outcome {
  readonly status: 'succeeded' | 'failed' | 'cancelled';
  readonly attempts: number;
  readonly value?: unknown;
  readonly error?: unknown;
}

interface RunConfig {
  readonly tasks: readonly TaskDefinition[];
  readonly topoOrder: readonly string[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signals: readonly (AbortSignal | undefined)[];
  readonly emit: Listener;
}

/** Resolves `true` after `ms`, or `false` as soon as `signal` aborts. */
function waitUnlessAborted(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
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

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Fresh runtime state for a single `DagScheduler.run()` call. */
class RunExecution {
  readonly #config: RunConfig;
  readonly #tasks: Map<string, TaskDefinition>;
  readonly #dependents = new Map<string, string[]>();
  readonly #remainingDeps = new Map<string, number>();
  readonly #status = new Map<string, TaskStatus>();
  readonly #results = new Map<string, TaskResult>();
  readonly #values = new Map<string, unknown>();
  readonly #settledOrder: string[] = [];
  readonly #controller = new AbortController();
  #ready: string[] = [];
  #running = 0;
  #resolveDone: () => void = () => {};

  constructor(config: RunConfig) {
    this.#config = config;
    this.#tasks = new Map(config.tasks.map((task) => [task.id, task]));

    for (const task of config.tasks) {
      this.#dependents.set(task.id, []);
      this.#status.set(task.id, 'pending');
    }
    for (const task of config.tasks) {
      const deps = task.deps ?? [];
      this.#remainingDeps.set(task.id, deps.length);
      for (const depId of deps) {
        this.#dependents.get(depId)?.push(task.id);
      }
    }

    this.#ready = config.topoOrder.filter((id) => this.#remainingDeps.get(id) === 0).sort(compareIds);
  }

  async execute(): Promise<RunSummary> {
    const done = new Promise<void>((resolve) => {
      this.#resolveDone = resolve;
    });

    this.#controller.signal.addEventListener('abort', () => this.#cancelPending(), { once: true });
    const unlinkSignals = this.#linkSignals();

    this.#dispatch();
    this.#checkDone();
    await done;

    unlinkSignals();

    const results = new Map<string, TaskResult>();
    for (const id of this.#tasks.keys()) {
      results.set(id, this.#results.get(id) as TaskResult);
    }
    return {
      succeeded: [...results.values()].every((result) => result.status === 'succeeded'),
      results,
      order: this.#settledOrder,
    };
  }

  #linkSignals(): () => void {
    const unlinks: (() => void)[] = [];
    for (const signal of this.#config.signals) {
      if (!signal) {
        continue;
      }

      if (signal.aborted) {
        this.#controller.abort(signal.reason);
        continue;
      }

      const onAbort = (): void => this.#controller.abort(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      unlinks.push(() => signal.removeEventListener('abort', onAbort));
    }
    return () => unlinks.forEach((unlink) => unlink());
  }

  #dispatch(): void {
    while (!this.#controller.signal.aborted && this.#running < this.#config.concurrency && this.#ready.length > 0) {
      const id = this.#ready.shift() as string;
      const task = this.#tasks.get(id) as TaskDefinition;
      this.#status.set(id, 'running');
      this.#running++;
      void this.#runTask(task).then((outcome) => this.#settle(id, outcome));
    }
  }

  async #runTask(task: TaskDefinition): Promise<Outcome> {
    const signal = this.#controller.signal;
    const results: ReadonlyMap<string, unknown> = new Map(
      (task.deps ?? []).map((depId) => [depId, this.#values.get(depId)]),
    );
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;

    for (let attempt = 1; ; attempt++) {
      this.#config.emit({ type: 'task:start', taskId: task.id, attempt });
      try {
        const value = await task.run({ taskId: task.id, attempt, signal, results });
        return { status: 'succeeded', attempts: attempt, value };
      } catch (error) {
        if (signal.aborted) {
          return { status: 'cancelled', attempts: attempt, error };
        }
        if (attempt > maxRetries) {
          return { status: 'failed', attempts: attempt, error };
        }

        this.#config.emit({ type: 'task:retry', taskId: task.id, attempt, error });
        if (!(await waitUnlessAborted(delayMs, signal))) {
          return { status: 'cancelled', attempts: attempt, error };
        }
      }
    }
  }

  #settle(id: string, outcome: Outcome): void {
    this.#running--;
    this.#record(id, outcome);

    if (outcome.status === 'succeeded') {
      this.#values.set(id, outcome.value);
      this.#releaseDependents(id);
    } else if (outcome.status === 'failed') {
      if (this.#config.failureMode === 'fail-fast') {
        this.#controller.abort();
      } else {
        this.#skipDependents(id);
      }
    }

    this.#dispatch();
    this.#checkDone();
  }

  #releaseDependents(id: string): void {
    for (const dependentId of this.#dependents.get(id) ?? []) {
      const left = (this.#remainingDeps.get(dependentId) ?? 0) - 1;
      this.#remainingDeps.set(dependentId, left);
      if (left === 0 && this.#status.get(dependentId) === 'pending') {
        this.#ready.push(dependentId);
      }
    }
    this.#ready.sort(compareIds);
  }

  #skipDependents(id: string): void {
    const doomed = new Set<string>();
    const queue = [id];
    while (queue.length > 0) {
      for (const dependentId of this.#dependents.get(queue.shift() as string) ?? []) {
        if (!doomed.has(dependentId)) {
          doomed.add(dependentId);
          queue.push(dependentId);
        }
      }
    }

    for (const dependentId of this.#config.topoOrder) {
      if (doomed.has(dependentId) && this.#status.get(dependentId) === 'pending') {
        this.#record(dependentId, { status: 'skipped', attempts: 0 });
      }
    }
  }

  #cancelPending(): void {
    this.#ready = [];
    for (const id of this.#config.topoOrder) {
      if (this.#status.get(id) === 'pending') {
        this.#record(id, { status: 'cancelled', attempts: 0 });
      }
    }
    this.#checkDone();
  }

  #record(id: string, outcome: Omit<Outcome, 'status'> & { readonly status: TerminalTaskStatus }): void {
    const result: TaskResult = {
      id,
      status: outcome.status,
      attempts: outcome.attempts,
      ...(outcome.status === 'succeeded' ? { value: outcome.value } : {}),
      ...('error' in outcome ? { error: outcome.error } : {}),
    };
    this.#status.set(id, outcome.status);
    this.#results.set(id, result);
    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      this.#settledOrder.push(id);
    }

    this.#config.emit({ type: 'task:complete', taskId: id, status: outcome.status, attempts: outcome.attempts });
  }

  #checkDone(): void {
    if (this.#results.size === this.#tasks.size) {
      this.#resolveDone();
    }
  }
}

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks: TaskDefinition[] = [];
  readonly #ids = new Set<string>();
  readonly #listeners = new Set<{ readonly listener: Listener }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError(
        'concurrency',
        `concurrency must be Infinity or a positive integer, got ${String(concurrency)}`,
      );
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        `failureMode must be 'fail-fast' or 'continue-on-error', got ${String(failureMode)}`,
      );
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    assertValidTaskId(task.id);
    if (this.#ids.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    assertValidRetry(task);

    const normalized: TaskDefinition = Object.freeze({
      ...task,
      deps: Object.freeze([...new Set(task.deps ?? [])]),
    });
    this.#tasks.push(normalized);
    this.#ids.add(task.id);
    return this;
  }

  onEvent(listener: Listener): () => void {
    const entry = { listener };
    this.#listeners.add(entry);
    return () => {
      this.#listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph(this.#tasks);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const topoOrder = topologicalSort(this.#tasks);

    return new RunExecution({
      tasks: [...this.#tasks],
      topoOrder,
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      signals: [this.#signal, signal],
      emit: (event) => {
        for (const { listener } of [...this.#listeners]) {
          listener(event);
        }
      },
    }).execute();
  }
}
