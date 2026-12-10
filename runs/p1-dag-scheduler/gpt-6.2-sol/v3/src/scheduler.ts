import { InvalidConfigError } from './errors.ts';
import { indexDependencies, validateGraph, validateTask } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
} from './types.ts';

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const deadline = performance.now() + delayMs;
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(): void {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        finish();
        return;
      }

      // Node clamps larger timeouts to one millisecond.
      timer = setTimeout(schedule, Math.min(Math.ceil(remaining), 2_147_483_647));
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #listeners = new Set<(event: RunEvent) => void>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'Expected Infinity or a positive integer');
    }

    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Expected fail-fast or continue-on-error');
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTask(task, this.#tasks);
    const { id, deps, retry, run } = task;
    this.#tasks.set(id, {
      id,
      deps: [...new Set(deps)],
      retry: retry === undefined
        ? undefined
        : { maxRetries: retry.maxRetries, delayMs: retry.delayMs },
      run: run.bind(task),
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = (event: RunEvent) => listener(event);
    this.#listeners.add(subscription);
    return () => {
      this.#listeners.delete(subscription);
    };
  }

  #emit(event: RunEvent): void {
    for (const listener of [...this.#listeners]) {
      try {
        listener(event);
      } catch {
        // Keep scheduling and notifying other listeners if an observer throws.
      }
    }
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const tasks = new Map(this.#tasks);
    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.#signal !== undefined) signals.push(this.#signal);
    if (signal !== undefined) signals.push(signal);
    const runSignal = AbortSignal.any(signals);

    const { ready, remaining, dependents } = indexDependencies(tasks.values());
    const pending = new Set(tasks.keys());

    const { promise, resolve } = Promise.withResolvers<RunSummary>();
    const results = new Map<string, TaskResult>();
    const order: string[] = [];
    let active = 0;
    let succeeded = 0;
    let dispatchQueued = false;

    const complete = (result: TaskResult): void => {
      const { id, status, attempts } = result;
      results.set(id, result);
      if (status === 'succeeded') succeeded += 1;
      if (status === 'succeeded' || status === 'failed') order.push(id);
      this.#emit({ type: 'task:complete', taskId: id, status, attempts });
    };

    function cancelPending(): void {
      for (const id of pending) {
        pending.delete(id);
        complete({ id, status: 'cancelled', attempts: 0 });
      }
      queueDispatch();
    }

    function skipDependents(id: string): void {
      const queue = [id];
      for (const parent of queue) {
        for (const child of dependents.get(parent) ?? []) {
          if (pending.delete(child)) {
            queue.push(child);
            complete({ id: child, status: 'skipped', attempts: 0 });
          }
        }
      }
    }

    const execute = async (task: TaskDefinition): Promise<void> => {
      const { id: taskId, deps, retry } = task;

      let attempt = 0;
      try {
        while (!runSignal.aborted) {
          const inputs = new Map<string, unknown>();
          for (const dep of deps ?? []) {
            inputs.set(dep, results.get(dep)!.value);
          }

          attempt += 1;
          this.#emit({ type: 'task:start', taskId, attempt });

          let value: unknown;
          try {
            value = await task.run({
              taskId,
              attempt,
              signal: runSignal,
              results: inputs,
            });
          } catch (error) {
            if (runSignal.aborted) break;

            if (attempt <= (retry?.maxRetries ?? 0)) {
              this.#emit({ type: 'task:retry', taskId, attempt, error });
              await waitForRetry(retry?.delayMs ?? 0, runSignal);
              continue;
            }

            complete({ id: taskId, status: 'failed', attempts: attempt, error });
            if (this.#failureMode === 'fail-fast') controller.abort();
            else skipDependents(taskId);
            return;
          }

          complete({ id: taskId, status: 'succeeded', attempts: attempt, value });
          if (!runSignal.aborted) {
            for (const child of dependents.get(taskId) ?? []) {
              const count = remaining.get(child)! - 1;
              remaining.set(child, count);
              if (count === 0) ready.push(child);
            }
          }
          return;
        }

        complete({ id: taskId, status: 'cancelled', attempts: attempt });
      } finally {
        active -= 1;
        queueDispatch();
      }
    };

    const dispatch = (): void => {
      dispatchQueued = false;
      while (!runSignal.aborted && active < this.#concurrency && ready.size > 0) {
        const id = ready.pop()!;
        pending.delete(id);
        active += 1;
        void execute(tasks.get(id)!);
      }

      if (active === 0 && pending.size === 0) {
        runSignal.removeEventListener('abort', cancelPending);
        resolve({ succeeded: succeeded === tasks.size, results, order });
      }
    };

    function queueDispatch(): void {
      if (!dispatchQueued) {
        dispatchQueued = true;
        queueMicrotask(dispatch);
      }
    }

    if (runSignal.aborted) {
      cancelPending();
    } else {
      runSignal.addEventListener('abort', cancelPending, { once: true });
      dispatch();
    }

    return promise;
  }
}
