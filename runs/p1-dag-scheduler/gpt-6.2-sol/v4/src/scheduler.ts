import { InvalidConfigError } from './errors.ts';
import { buildDependents, ReadyQueue, validateGraph, validateTask } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from './types.ts';

type EventListener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<EventListener>();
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
    validateTask(task, this.tasks);

    const { id, deps, retry } = task;
    this.tasks.set(id, {
      id,
      deps: [...new Set(deps)],
      retry: retry && { maxRetries: retry.maxRetries, delayMs: retry.delayMs },
      run: task.run.bind(task),
    });

    return this;
  }

  onEvent(listener: EventListener): () => void {
    const subscription: EventListener = event => listener(event);
    this.listeners.add(subscription);

    return () => {
      this.listeners.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const pending = new Map(this.tasks);
    const taskCount = pending.size;
    const dependents = buildDependents([...pending.values()]);
    const remaining = new Map<string, number>();
    const ready = new ReadyQueue();
    const results = new Map<string, TaskResult>();
    const order: string[] = [];
    let running = 0;

    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.signal) signals.push(this.signal);
    if (signal) signals.push(signal);
    const runSignal = AbortSignal.any(signals);

    for (const task of pending.values()) {
      const count = task.deps?.length ?? 0;
      remaining.set(task.id, count);
      if (count === 0) ready.push(task.id);
    }

    const record = (result: TaskResult): void => {
      results.set(result.id, result);

      if (result.status === 'succeeded' || result.status === 'failed') {
        order.push(result.id);
      }

      this.emit({
        type: 'task:complete',
        taskId: result.id,
        status: result.status,
        attempts: result.attempts,
      });
    };

    const skipDependents = (id: string): void => {
      const queue = [id];

      for (const ancestor of queue) {
        for (const dependent of dependents.get(ancestor) ?? []) {
          if (runSignal.aborted) return;
          if (!pending.delete(dependent)) continue;

          queue.push(dependent);
          record({ id: dependent, status: 'skipped', attempts: 0 });
        }
      }
    };

    let changed = Promise.withResolvers<void>();
    const wake = (): void => changed.resolve();

    const finish = (result: TaskResult): void => {
      running -= 1;

      if (result.status === 'failed' && this.failureMode === 'fail-fast') {
        controller.abort(result.error);
      }

      record(result);

      if (!runSignal.aborted) {
        if (result.status === 'failed') skipDependents(result.id);

        if (result.status === 'succeeded') {
          for (const dependent of dependents.get(result.id) ?? []) {
            if (!pending.has(dependent)) continue;

            const count = remaining.get(dependent)! - 1;
            remaining.set(dependent, count);
            if (count === 0) ready.push(dependent);
          }
        }
      }

      wake();
    };

    runSignal.addEventListener('abort', wake, { once: true });

    try {
      while (results.size < taskCount) {
        changed = Promise.withResolvers<void>();

        while (!runSignal.aborted && running < this.concurrency) {
          const id = ready.pop();
          if (id === undefined) break;

          const task = pending.get(id)!;
          pending.delete(id);
          running += 1;

          const values = new Map<string, unknown>();
          for (const depId of task.deps ?? []) {
            values.set(depId, results.get(depId)!.value);
          }

          void this.execute(task, runSignal, values, finish);
        }

        if (runSignal.aborted) {
          for (const id of pending.keys()) {
            pending.delete(id);
            record({ id, status: 'cancelled', attempts: 0 });
          }
        }

        if (results.size < taskCount) await changed.promise;
      }
    } finally {
      runSignal.removeEventListener('abort', wake);
    }

    return {
      succeeded: [...results.values()].every(result => result.status === 'succeeded'),
      results,
      order,
    };
  }

  private async execute(
    task: TaskDefinition,
    signal: AbortSignal,
    results: ReadonlyMap<string, unknown>,
    finish: (result: TaskResult) => void,
  ): Promise<void> {
    const { id, retry } = task;
    const maxRetries = retry?.maxRetries ?? 0;
    let attempts = 0;

    while (!signal.aborted) {
      attempts += 1;
      const context: TaskContext = { taskId: id, attempt: attempts, signal, results };
      this.emit({ type: 'task:start', taskId: id, attempt: attempts });

      let value: unknown;
      try {
        value = await task.run(context);
      } catch (error) {
        if (signal.aborted) break;

        if (attempts > maxRetries) {
          finish({ id, status: 'failed', attempts, error });
          return;
        }

        this.emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
        await waitForRetry(retry?.delayMs ?? 0, signal);
        continue;
      }

      finish({ id, status: 'succeeded', attempts, value });
      return;
    }

    finish({ id, status: 'cancelled', attempts });
  }

  private emit(event: RunEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // An observer's failure must not interrupt task execution.
      }
    }
  }
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  while (delayMs > 0 && !signal.aborted) {
    // Node clamps larger timer values to 1 ms.
    const interval = Math.min(delayMs, 2_147_483_647);

    await new Promise<void>(resolve => {
      const timer = setTimeout(done, interval);
      signal.addEventListener('abort', done, { once: true });

      function done(): void {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        resolve();
      }
    });

    delayMs -= interval;
  }
}
