import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { SortedIdQueue, topologicalSort, validateGraph, validateTaskConfig } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
  TerminalTaskStatus,
} from './types.ts';

type Listener = (event: RunEvent) => void;

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #listeners = new Set<{ readonly fn: Listener }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;
    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', `failureMode must be 'fail-fast' or 'continue-on-error'`);
    }
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskConfig(task);
    if (this.#tasks.has(task.id)) throw new DuplicateTaskError(task.id);
    const deps = task.deps === undefined ? undefined : Object.freeze([...new Set(task.deps)]);
    this.#tasks.set(task.id, Object.freeze({ ...task, deps }) as TaskDefinition);
    return this;
  }

  onEvent(listener: Listener): () => void {
    const entry = { fn: listener };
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
    const tasks = [...this.#tasks.values()];
    const run = new Run(tasks, {
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      signals: [this.#signal, signal].filter((s): s is AbortSignal => s !== undefined),
      emit: (event) => {
        for (const entry of [...this.#listeners]) entry.fn(event);
      },
    });
    return run.execute();
  }
}

interface RunConfig {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signals: readonly AbortSignal[];
  readonly emit: (event: RunEvent) => void;
}

type RuntimeState = 'pending' | 'running' | 'settled';

/** Mutable state of a single `DagScheduler.run()` invocation. */
class Run {
  readonly #config: RunConfig;
  readonly #tasks: ReadonlyMap<string, TaskDefinition>;
  /** Deterministic order used when settling many unstarted tasks at once. */
  readonly #topoOrder: readonly string[];
  readonly #dependents = new Map<string, string[]>();
  readonly #remainingDeps = new Map<string, number>();
  readonly #state = new Map<string, RuntimeState>();
  readonly #results = new Map<string, TaskResult>();
  readonly #values = new Map<string, unknown>();
  readonly #order: string[] = [];
  readonly #ready = new SortedIdQueue();
  readonly #controller = new AbortController();
  #running = 0;
  #finished = false;
  #resolve: (summary: RunSummary) => void = () => {};

  constructor(tasks: readonly TaskDefinition[], config: RunConfig) {
    this.#config = config;
    this.#tasks = new Map(tasks.map((t) => [t.id, t]));
    this.#topoOrder = topologicalSort(tasks);
    for (const task of tasks) {
      const deps = task.deps ?? [];
      this.#state.set(task.id, 'pending');
      this.#remainingDeps.set(task.id, deps.length);
      for (const dep of deps) {
        const list = this.#dependents.get(dep);
        if (list) list.push(task.id);
        else this.#dependents.set(dep, [task.id]);
      }
    }
  }

  execute(): Promise<RunSummary> {
    const external = this.#config.signals;
    const onExternalAbort = (event: Event): void => {
      this.#abort((event.target as AbortSignal).reason);
    };
    return new Promise<RunSummary>((resolve) => {
      this.#resolve = (summary) => {
        for (const s of external) s.removeEventListener('abort', onExternalAbort);
        resolve(summary);
      };
      const preAborted = external.find((s) => s.aborted);
      if (preAborted) {
        this.#abort(preAborted.reason);
        return;
      }
      for (const s of external) s.addEventListener('abort', onExternalAbort, { once: true });
      for (const [id, remaining] of this.#remainingDeps) if (remaining === 0) this.#ready.push(id);
      this.#dispatch();
      this.#finishIfDone();
    });
  }

  #dispatch(): void {
    while (this.#running < this.#config.concurrency && this.#ready.size > 0 && !this.#controller.signal.aborted) {
      const id = this.#ready.shift();
      if (this.#state.get(id) !== 'pending') continue;
      this.#state.set(id, 'running');
      this.#running++;
      void this.#execute(this.#tasks.get(id)!);
    }
  }

  async #execute(task: TaskDefinition): Promise<void> {
    const signal = this.#controller.signal;
    const results = new Map<string, unknown>();
    for (const dep of task.deps ?? []) results.set(dep, this.#values.get(dep));
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;

    for (let attempt = 1; ; attempt++) {
      const ctx: TaskContext = { taskId: task.id, attempt, signal, results };
      this.#config.emit({ type: 'task:start', taskId: task.id, attempt });
      try {
        const value = await task.run(ctx);
        this.#settle(task.id, { id: task.id, status: 'succeeded', attempts: attempt, value });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.#settle(task.id, { id: task.id, status: 'cancelled', attempts: attempt, error });
          return;
        }
        if (attempt > maxRetries) {
          this.#settle(task.id, { id: task.id, status: 'failed', attempts: attempt, error });
          return;
        }
        this.#config.emit({ type: 'task:retry', taskId: task.id, attempt, error });
        if (!(await sleep(delayMs, signal))) {
          this.#settle(task.id, { id: task.id, status: 'cancelled', attempts: attempt, error });
          return;
        }
      }
    }
  }

  #settle(id: string, result: TaskResult): void {
    const wasRunning = this.#state.get(id) === 'running';
    this.#state.set(id, 'settled');
    this.#results.set(id, result);
    if (result.status === 'succeeded') this.#values.set(id, result.value);
    if (result.status === 'succeeded' || result.status === 'failed') this.#order.push(id);
    this.#config.emit({ type: 'task:complete', taskId: id, status: result.status, attempts: result.attempts });
    if (!wasRunning) return;

    this.#running--;
    if (result.status === 'succeeded') {
      for (const dependent of this.#dependents.get(id) ?? []) {
        const remaining = this.#remainingDeps.get(dependent)! - 1;
        this.#remainingDeps.set(dependent, remaining);
        if (remaining === 0 && this.#state.get(dependent) === 'pending') this.#ready.push(dependent);
      }
    } else if (result.status === 'failed') {
      if (this.#config.failureMode === 'fail-fast') this.#abort(result.error);
      else this.#skipDependentsOf(id);
    }
    this.#dispatch();
    this.#finishIfDone();
  }

  #skipDependentsOf(failedId: string): void {
    const doomed = new Set<string>();
    const stack = [failedId];
    while (stack.length > 0) {
      for (const dependent of this.#dependents.get(stack.pop()!) ?? []) {
        if (!doomed.has(dependent)) {
          doomed.add(dependent);
          stack.push(dependent);
        }
      }
    }
    this.#settlePending('skipped', (id) => doomed.has(id));
  }

  #abort(reason: unknown): void {
    if (this.#controller.signal.aborted) return;
    this.#controller.abort(reason);
    this.#settlePending('cancelled', () => true);
    this.#finishIfDone();
  }

  #settlePending(status: TerminalTaskStatus, include: (id: string) => boolean): void {
    for (const id of this.#topoOrder) {
      if (this.#state.get(id) === 'pending' && include(id)) {
        this.#settle(id, { id, status, attempts: 0 });
      }
    }
  }

  #finishIfDone(): void {
    if (this.#finished || this.#results.size < this.#tasks.size) return;
    this.#finished = true;
    const results = new Map<string, TaskResult>();
    for (const id of this.#tasks.keys()) results.set(id, this.#results.get(id)!);
    const succeeded = [...results.values()].every((r) => r.status === 'succeeded');
    this.#resolve({ succeeded, results, order: [...this.#order] });
  }
}

/** Resolves `true` after `ms`, or `false` as soon as `signal` aborts. */
function sleep(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);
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
