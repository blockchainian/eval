import { InvalidConfigError } from './errors.ts';
import { indexDependents, ReadyQueue, validateGraph, validateTask } from './graph.ts';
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

function invokeTask(task: TaskDefinition, context: TaskContext): Promise<unknown> {
  try {
    return Promise.resolve(task.run(context));
  } catch (error) {
    return Promise.reject(error);
  }
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  const deadline = performance.now() + delayMs;
  let remaining = delayMs;

  while (remaining > 0 && !signal.aborted) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, Math.min(Math.ceil(remaining), 2_147_483_647));
      signal.addEventListener('abort', finish, { once: true });

      function finish(): void {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
    });

    remaining = deadline - performance.now();
  }
}

async function executeTask(
  task: TaskDefinition,
  results: ReadonlyMap<string, unknown>,
  signal: AbortSignal,
  emit: EventListener,
  settle: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry } = task;
  let attempts = 0;

  while (!signal.aborted) {
    const attempt = ++attempts;
    emit({ type: 'task:start', taskId: id, attempt });

    let value: unknown;
    try {
      value = await invokeTask(task, { taskId: id, attempt, signal, results });
    } catch (error) {
      if (signal.aborted) break;
      if (attempt > (retry?.maxRetries ?? 0)) {
        settle({ id, status: 'failed', attempts, error });
        return;
      }

      emit({ type: 'task:retry', taskId: id, attempt, error });
      await waitForRetry(retry?.delayMs ?? 0, signal);
      continue;
    }

    settle({ id, status: 'succeeded', attempts, value });
    return;
  }

  settle({ id, status: 'cancelled', attempts });
}

export class DagScheduler {
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #listeners = new Set<EventListener>();
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Unknown failure mode');
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTask(task, this.#tasks);

    this.#tasks.set(task.id, {
      id: task.id,
      deps: task.deps && [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: task.run,
    });
    return this;
  }

  onEvent(listener: EventListener): () => void {
    const subscription: EventListener = (event) => listener(event);
    this.#listeners.add(subscription);

    return () => {
      this.#listeners.delete(subscription);
    };
  }

  #emit = (event: RunEvent): void => {
    for (const listener of [...this.#listeners]) {
      try {
        listener(event);
      } catch {
        // A listener must not interrupt a task transition or strand the run.
      }
    }
  };

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const tasks = new Map(this.#tasks);
    const pending = new Set(tasks.keys());
    const results = new Map<string, TaskResult>();
    const order: string[] = [];
    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.#signal) signals.push(this.#signal);
    if (signal) signals.push(signal);
    const effectiveSignal = AbortSignal.any(signals);

    const dependents = indexDependents(tasks.values());
    const remaining = new Map<string, number>();
    const ready = new ReadyQueue();
    let running = 0;
    let succeeded = true;

    for (const { id, deps } of tasks.values()) {
      const count = deps?.length ?? 0;
      remaining.set(id, count);
      if (count === 0) ready.push(id);
    }

    const complete = (result: TaskResult): void => {
      const { id, status, attempts } = result;
      results.set(id, result);
      succeeded &&= status === 'succeeded';
      if (status === 'succeeded' || status === 'failed') order.push(id);

      if (status === 'failed' && this.#failureMode === 'fail-fast') {
        controller.abort(result.error);
      }
      this.#emit({ type: 'task:complete', taskId: id, status, attempts });
    };

    const skipDependents = (id: string): void => {
      const toVisit = [...(dependents.get(id) ?? [])];

      while (toVisit.length > 0 && !effectiveSignal.aborted) {
        const child = toVisit.pop()!;
        if (!pending.delete(child)) continue;

        complete({ id: child, status: 'skipped', attempts: 0 });
        for (const descendant of dependents.get(child) ?? []) {
          toVisit.push(descendant);
        }
      }
    };

    return new Promise<RunSummary>((resolve) => {
      const onAbort = (): void => queueMicrotask(dispatch);

      const onSettled = (result: TaskResult): void => {
        running--;
        complete(result);

        if (result.status === 'succeeded') {
          for (const child of dependents.get(result.id) ?? []) {
            const count = remaining.get(child)! - 1;
            remaining.set(child, count);
            if (count === 0) ready.push(child);
          }
        }
        if (result.status === 'failed' && !effectiveSignal.aborted) {
          skipDependents(result.id);
        }

        dispatch();
      };

      const start = (id: string): void => {
        const task = tasks.get(id)!;
        const values = new Map<string, unknown>();

        for (const dep of task.deps ?? []) {
          values.set(dep, results.get(dep)!.value);
        }

        pending.delete(id);
        running++;
        void executeTask(task, values, effectiveSignal, this.#emit, onSettled);
      };

      function cancelPending(): void {
        for (const id of pending) {
          pending.delete(id);
          complete({ id, status: 'cancelled', attempts: 0 });
        }
      }

      const dispatch = (): void => {
        while (!effectiveSignal.aborted && running < this.#concurrency) {
          const id = ready.pop();
          if (id === undefined) break;

          start(id);
        }

        if (effectiveSignal.aborted) cancelPending();

        if (results.size === tasks.size) {
          effectiveSignal.removeEventListener('abort', onAbort);
          resolve({ succeeded, results, order });
        }
      };

      effectiveSignal.addEventListener('abort', onAbort, { once: true });
      dispatch();
    });
  }
}
