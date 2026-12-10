import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { checkRetryPolicy, checkTaskId, insertSorted, topologicalSort, validateGraph } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
  TaskStatus,
} from './types.ts';

type Listener = (event: RunEvent) => void;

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

/** Runtime state of a single `DagScheduler.run()` call. */
class Execution {
  private readonly controller = new AbortController();
  private readonly status = new Map<string, TaskStatus>();
  private readonly remainingDeps = new Map<string, number>();
  private readonly dependents = new Map<string, string[]>();
  private readonly values = new Map<string, unknown>();
  private readonly results = new Map<string, TaskResult>();
  private readonly order: string[] = [];
  private readonly ready: string[] = [];
  private running = 0;
  private finish: () => void = () => {};
  private readonly tasks: ReadonlyMap<string, TaskDefinition>;
  private readonly topoOrder: readonly string[];
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly emit: Listener;

  constructor(
    tasks: ReadonlyMap<string, TaskDefinition>,
    topoOrder: readonly string[],
    concurrency: number,
    failureMode: FailureMode,
    emit: Listener,
  ) {
    this.tasks = tasks;
    this.topoOrder = topoOrder;
    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.emit = emit;

    for (const task of tasks.values()) {
      const deps = task.deps ?? [];
      this.status.set(task.id, 'pending');
      this.remainingDeps.set(task.id, deps.length);
      for (const depId of deps) {
        const list = this.dependents.get(depId) ?? [];
        list.push(task.id);
        this.dependents.set(depId, list);
      }

      if (deps.length === 0) {
        insertSorted(this.ready, task.id);
      }
    }
  }

  async execute(externalSignals: readonly AbortSignal[]): Promise<RunSummary> {
    const done = new Promise<void>((resolve) => {
      this.finish = resolve;
    });

    const signal = this.controller.signal;
    signal.addEventListener('abort', () => this.cancelPending(), { once: true });

    const forwardAbort = (): void => {
      this.controller.abort(externalSignals.find((s) => s.aborted)?.reason);
    };
    for (const external of externalSignals) {
      external.addEventListener('abort', forwardAbort, { once: true });
    }

    try {
      if (externalSignals.some((s) => s.aborted)) {
        forwardAbort();
      }

      this.dispatch();
      this.checkDone();
      await done;
    } finally {
      for (const external of externalSignals) {
        external.removeEventListener('abort', forwardAbort);
      }
    }

    const succeeded = [...this.results.values()].every((result) => result.status === 'succeeded');
    const results = new Map([...this.tasks.keys()].map((id) => [id, this.results.get(id) as TaskResult] as const));
    return { succeeded, results, order: this.order };
  }

  private dispatch(): void {
    while (!this.controller.signal.aborted && this.running < this.concurrency && this.ready.length > 0) {
      const id = this.ready.shift() as string;
      this.running += 1;
      this.status.set(id, 'running');
      void this.runTask(id).then(() => {
        this.running -= 1;
        this.dispatch();
        this.checkDone();
      });
    }
  }

  private checkDone(): void {
    if (this.results.size === this.tasks.size) {
      this.finish();
    }
  }

  private async runTask(id: string): Promise<void> {
    const task = this.tasks.get(id) as TaskDefinition;
    const signal = this.controller.signal;
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;
    const results = new Map((task.deps ?? []).map((depId) => [depId, this.values.get(depId)] as const));

    for (let attempt = 1; ; attempt += 1) {
      try {
        this.emit({ type: 'task:start', taskId: id, attempt });
        const value = await task.run({ taskId: id, attempt, signal, results });
        this.settle({ id, status: 'succeeded', attempts: attempt, value });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.settle({ id, status: 'cancelled', attempts: attempt, error });
          return;
        }

        if (attempt > maxRetries) {
          this.settle({ id, status: 'failed', attempts: attempt, error });
          return;
        }

        this.emit({ type: 'task:retry', taskId: id, attempt, error });
        const waited = await sleep(delayMs, signal);
        if (!waited || signal.aborted) {
          this.settle({ id, status: 'cancelled', attempts: attempt, error });
          return;
        }
      }
    }
  }

  private settle(result: TaskResult): void {
    const { id, status, attempts } = result;
    this.status.set(id, status);
    this.results.set(id, result);
    if (status === 'succeeded' || status === 'failed') {
      this.order.push(id);
    }

    this.emit({ type: 'task:complete', taskId: id, status, attempts });

    if (status === 'succeeded') {
      this.values.set(id, result.value);
      this.releaseDependents(id);
    } else if (status === 'failed') {
      if (this.failureMode === 'fail-fast') {
        this.controller.abort(result.error);
      } else {
        this.skipDependents(id);
      }
    }
  }

  private releaseDependents(id: string): void {
    for (const dependentId of this.dependents.get(id) ?? []) {
      const remaining = (this.remainingDeps.get(dependentId) as number) - 1;
      this.remainingDeps.set(dependentId, remaining);
      if (remaining === 0 && this.status.get(dependentId) === 'pending') {
        insertSorted(this.ready, dependentId);
      }
    }
  }

  private skipDependents(id: string): void {
    const affected = new Set<string>();
    const queue = [id];
    while (queue.length > 0) {
      const current = queue.shift() as string;
      for (const dependentId of this.dependents.get(current) ?? []) {
        if (!affected.has(dependentId)) {
          affected.add(dependentId);
          queue.push(dependentId);
        }
      }
    }

    for (const taskId of this.topoOrder) {
      if (affected.has(taskId) && this.status.get(taskId) === 'pending') {
        this.settle({ id: taskId, status: 'skipped', attempts: 0 });
      }
    }
  }

  private cancelPending(): void {
    this.ready.length = 0;
    for (const taskId of this.topoOrder) {
      if (this.status.get(taskId) === 'pending') {
        this.settle({ id: taskId, status: 'cancelled', attempts: 0 });
      }
    }

    this.checkDone();
  }
}

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal: AbortSignal | undefined;
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<{ readonly listener: Listener }>();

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
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    checkTaskId(task.id);
    if (this.tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    checkRetryPolicy(task.retry);

    const normalized: TaskDefinition = task.deps === undefined ? { ...task } : { ...task, deps: [...new Set(task.deps)] };
    this.tasks.set(task.id, normalized);
    return this;
  }

  onEvent(listener: Listener): () => void {
    const entry = { listener };
    this.listeners.add(entry);
    return () => {
      this.listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const topoOrder = topologicalSort([...this.tasks.values()]);

    const emit = (event: RunEvent): void => {
      for (const entry of [...this.listeners]) {
        entry.listener(event);
      }
    };
    const externalSignals = [this.signal, signal].filter((s): s is AbortSignal => s !== undefined);
    const execution = new Execution(new Map(this.tasks), topoOrder, this.concurrency, this.failureMode, emit);
    return execution.execute(externalSignals);
  }
}
