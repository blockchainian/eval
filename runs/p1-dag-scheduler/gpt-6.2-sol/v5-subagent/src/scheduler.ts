import { InvalidConfigError } from './errors.ts';
import { buildDependencyState, ReadyTasks, validateGraph, validateTaskConfig } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
} from './types.ts';

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<(event: RunEvent) => void>();
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal: AbortSignal | undefined;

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
    validateTaskConfig(task, this.tasks);

    this.tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: task.run,
    });

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = (event: RunEvent) => listener(event);
    this.listeners.add(subscription);

    return () => { this.listeners.delete(subscription); };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const tasks = new Map(this.tasks);
    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.signal) signals.push(this.signal);
    if (signal) signals.push(signal);
    const runSignal = AbortSignal.any(signals);

    return new Promise((resolve) => {
      const graph = buildDependencyState(tasks.values());
      const pending = new Set(tasks.keys());
      const results = new Map<string, TaskResult>();
      const order: string[] = [];
      const ready = new ReadyTasks();

      let running = 0;
      let succeeded = 0;
      let dispatchQueued = false;

      for (const [id, node] of graph) {
        if (node.remaining === 0) ready.push(id);
      }

      const complete = (result: TaskResult) => {
        const { id, status, attempts } = result;
        results.set(id, result);
        if (status === 'succeeded' || status === 'failed') order.push(id);
        if (status === 'succeeded') succeeded += 1;

        this.emit({ type: 'task:complete', taskId: id, status, attempts });
      };

      const finish = () => {
        if (results.size !== tasks.size) return;

        runSignal.removeEventListener('abort', cancelPending);
        resolve({
          succeeded: succeeded === tasks.size,
          results,
          order,
        });
      };

      const cancelPending = () => {
        for (const id of pending) {
          pending.delete(id);
          complete({ id, status: 'cancelled', attempts: 0 });
        }

        finish();
      };

      const skipDependents = (id: string) => {
        const blocked = [...graph.get(id)!.dependents];

        for (let index = 0; index < blocked.length; index += 1) {
          const dependentId = blocked[index];
          if (!pending.delete(dependentId)) continue;

          complete({ id: dependentId, status: 'skipped', attempts: 0 });
          for (const nextId of graph.get(dependentId)!.dependents) blocked.push(nextId);
        }
      };

      const settle = (result: TaskResult) => {
        running -= 1;
        complete(result);

        if (result.status === 'failed') {
          if (this.failureMode === 'fail-fast') {
            controller.abort(result.error);
          } else {
            skipDependents(result.id);
          }
        } else if (result.status === 'succeeded' && !runSignal.aborted) {
          for (const dependentId of graph.get(result.id)!.dependents) {
            const dependent = graph.get(dependentId)!;
            dependent.remaining -= 1;
            if (dependent.remaining === 0) ready.push(dependentId);
          }
        }

        finish();
        if (!dispatchQueued && !runSignal.aborted && pending.size > 0 && ready.size > 0) {
          dispatchQueued = true;
          queueMicrotask(dispatch);
        }
      };

      const dispatch = () => {
        dispatchQueued = false;

        while (!runSignal.aborted && running < this.concurrency && ready.size > 0) {
          const id = ready.pop()!;
          if (!pending.delete(id)) continue;

          const task = tasks.get(id)!;
          const dependencyResults = new Map<string, unknown>();
          for (const dependencyId of task.deps ?? []) {
            dependencyResults.set(dependencyId, results.get(dependencyId)!.value);
          }

          running += 1;
          void this.execute(task, runSignal, dependencyResults, settle);
        }

        finish();
      };

      if (runSignal.aborted) {
        cancelPending();
      } else {
        runSignal.addEventListener('abort', cancelPending, { once: true });
        dispatch();
      }
    });
  }

  private emit(event: RunEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // A listener failure must not interrupt task execution or settlement.
      }
    }
  }

  private async execute(
    task: TaskDefinition,
    signal: AbortSignal,
    results: ReadonlyMap<string, unknown>,
    settle: (result: TaskResult) => void,
  ): Promise<void> {
    const { id, retry } = task;
    const maxRetries = retry?.maxRetries ?? 0;
    const delayMs = retry?.delayMs ?? 0;
    let attempts = 0;

    while (!signal.aborted) {
      attempts += 1;
      this.emit({ type: 'task:start', taskId: id, attempt: attempts });

      let output: unknown;
      try {
        output = task.run({ taskId: id, attempt: attempts, signal, results });
      } catch (error) {
        output = Promise.reject(error);
      }

      let result: TaskResult;
      try {
        const value = await output;
        result = { id, status: 'succeeded', attempts, value };
      } catch (error) {
        if (signal.aborted) break;

        if (attempts <= maxRetries) {
          this.emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
          await waitForRetry(delayMs, signal);
          continue;
        }

        result = { id, status: 'failed', attempts, error };
      }

      settle(result);
      return;
    }

    settle({ id, status: 'cancelled', attempts });
  }
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  // Node timers clamp larger delays to one millisecond.
  const maxTimerDelay = 2_147_483_647;

  for (let remaining = delayMs; remaining > 0 && !signal.aborted; remaining -= maxTimerDelay) {
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      };

      const timer = setTimeout(finish, Math.ceil(Math.min(remaining, maxTimerDelay)));
      signal.addEventListener('abort', finish, { once: true });
    });
  }
}
