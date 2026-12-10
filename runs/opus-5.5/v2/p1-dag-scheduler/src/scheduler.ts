import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { assertValidRetryPolicy, assertValidTaskId, compareIds, topologicalSort, validateGraph } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
  TaskStatus,
  TerminalTaskStatus,
} from './types.ts';

type Emit = (event: RunEvent) => void;

interface Outcome {
  readonly status: TerminalTaskStatus;
  readonly value?: unknown;
  readonly error?: unknown;
}

const FAILURE_MODES: readonly FailureMode[] = ['fail-fast', 'continue-on-error'];

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #listeners = new Set<{ readonly listener: (event: RunEvent) => void }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }

    if (!FAILURE_MODES.includes(failureMode)) {
      throw new InvalidConfigError('failureMode', `failureMode must be one of: ${FAILURE_MODES.join(', ')}`);
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    assertValidTaskId(task.id);
    if (this.#tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    assertValidRetryPolicy(task.retry);

    const stored: TaskDefinition = {
      ...task,
      ...(task.deps !== undefined && { deps: Object.freeze([...new Set(task.deps)]) }),
    };
    this.#tasks.set(task.id, Object.freeze(stored));

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry = { listener };
    this.#listeners.add(entry);

    return () => {
      this.#listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const emit: Emit = (event) => {
      for (const { listener } of [...this.#listeners]) {
        listener(event);
      }
    };
    const external = [this.#signal, signal].filter((s): s is AbortSignal => s !== undefined);

    return new Run([...this.#tasks.values()], this.#concurrency, this.#failureMode, emit).execute(external);
  }
}

/** Runtime state of a single `DagScheduler.run()` call. */
class Run {
  readonly #tasks: ReadonlyMap<string, TaskDefinition>;
  readonly #topoOrder: readonly string[];
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #emit: Emit;

  readonly #controller = new AbortController();
  readonly #status = new Map<string, TaskStatus>();
  readonly #attempts = new Map<string, number>();
  readonly #outcomes = new Map<string, Outcome>();
  readonly #remainingDeps = new Map<string, number>();
  readonly #dependents = new Map<string, string[]>();
  readonly #order: string[] = [];
  readonly #ready: string[] = [];
  #running = 0;
  #resolve: (summary: RunSummary) => void = () => {};

  constructor(tasks: readonly TaskDefinition[], concurrency: number, failureMode: FailureMode, emit: Emit) {
    this.#tasks = new Map(tasks.map((task) => [task.id, task]));
    this.#topoOrder = topologicalSort(tasks);
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#emit = emit;

    for (const task of tasks) {
      const deps = task.deps ?? [];
      this.#status.set(task.id, 'pending');
      this.#attempts.set(task.id, 0);
      this.#remainingDeps.set(task.id, deps.length);
      if (deps.length === 0) {
        this.#ready.push(task.id);
      }
      for (const depId of deps) {
        const list = this.#dependents.get(depId) ?? [];
        list.push(task.id);
        this.#dependents.set(depId, list);
      }
    }
  }

  execute(external: readonly AbortSignal[]): Promise<RunSummary> {
    const done = new Promise<RunSummary>((resolve) => {
      this.#resolve = resolve;
    });

    const forwardAbort = (): void => {
      this.#controller.abort();
    };
    for (const signal of external) {
      signal.addEventListener('abort', forwardAbort, { once: true });
    }
    this.#controller.signal.addEventListener('abort', () => this.#cancelPending(), { once: true });

    if (external.some((signal) => signal.aborted)) {
      this.#controller.abort();
    }
    this.#dispatch();
    this.#finishIfDone();

    return done.finally(() => {
      for (const signal of external) {
        signal.removeEventListener('abort', forwardAbort);
      }
    });
  }

  #dispatch(): void {
    this.#ready.sort(compareIds);
    while (!this.#controller.signal.aborted && this.#running < this.#concurrency && this.#ready.length > 0) {
      const id = this.#ready.shift()!;
      this.#running++;
      this.#status.set(id, 'running');
      void this.#runTask(this.#tasks.get(id)!).then((outcome) => this.#onTaskSettled(id, outcome));
    }
  }

  async #runTask(task: TaskDefinition): Promise<Outcome> {
    const signal = this.#controller.signal;
    const results = new Map((task.deps ?? []).map((depId) => [depId, this.#outcomes.get(depId)!.value]));
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;

    for (let attempt = 1; ; attempt++) {
      const ctx: TaskContext = { taskId: task.id, attempt, signal, results };
      this.#attempts.set(task.id, attempt);
      this.#emit({ type: 'task:start', taskId: task.id, attempt });

      try {
        return { status: 'succeeded', value: await task.run(ctx) };
      } catch (error) {
        if (signal.aborted) {
          return { status: 'cancelled', error };
        }
        if (attempt > maxRetries) {
          return { status: 'failed', error };
        }

        this.#emit({ type: 'task:retry', taskId: task.id, attempt, error });
        if (!(await abortableDelay(delayMs, signal))) {
          return { status: 'cancelled', error };
        }
      }
    }
  }

  #onTaskSettled(id: string, outcome: Outcome): void {
    this.#running--;
    this.#settle(id, outcome);

    if (outcome.status === 'succeeded') {
      for (const dependentId of this.#dependents.get(id) ?? []) {
        const remaining = this.#remainingDeps.get(dependentId)! - 1;
        this.#remainingDeps.set(dependentId, remaining);
        if (remaining === 0 && this.#status.get(dependentId) === 'pending') {
          this.#ready.push(dependentId);
        }
      }
    }

    if (outcome.status === 'failed') {
      if (this.#failureMode === 'fail-fast') {
        this.#controller.abort();
      } else {
        this.#skipDependentsOf(id);
      }
    }

    this.#dispatch();
    this.#finishIfDone();
  }

  #skipDependentsOf(failedId: string): void {
    const doomed = new Set<string>();
    const queue = [failedId];
    while (queue.length > 0) {
      for (const dependentId of this.#dependents.get(queue.shift()!) ?? []) {
        if (!doomed.has(dependentId)) {
          doomed.add(dependentId);
          queue.push(dependentId);
        }
      }
    }

    for (const id of this.#topoOrder) {
      if (doomed.has(id) && this.#status.get(id) === 'pending') {
        this.#settle(id, { status: 'skipped' });
      }
    }
  }

  #cancelPending(): void {
    this.#ready.length = 0;
    for (const id of this.#topoOrder) {
      if (this.#status.get(id) === 'pending') {
        this.#settle(id, { status: 'cancelled' });
      }
    }
  }

  #settle(id: string, outcome: Outcome): void {
    this.#status.set(id, outcome.status);
    this.#outcomes.set(id, outcome);
    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      this.#order.push(id);
    }

    this.#emit({ type: 'task:complete', taskId: id, status: outcome.status, attempts: this.#attempts.get(id)! });
  }

  #finishIfDone(): void {
    if (this.#outcomes.size < this.#tasks.size) {
      return;
    }

    const results = new Map<string, TaskResult>();
    for (const id of this.#tasks.keys()) {
      const outcome = this.#outcomes.get(id)!;
      results.set(id, {
        id,
        status: outcome.status,
        attempts: this.#attempts.get(id)!,
        ...('value' in outcome && { value: outcome.value }),
        ...('error' in outcome && { error: outcome.error }),
      });
    }

    this.#resolve({
      succeeded: [...results.values()].every((result) => result.status === 'succeeded'),
      results,
      order: [...this.#order],
    });
  }
}

/** Resolves `true` after `ms`, or `false` as soon as `signal` aborts. */
function abortableDelay(ms: number, signal: AbortSignal): Promise<boolean> {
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
