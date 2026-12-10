import { InvalidConfigError } from './errors.ts';
import { indexDependencies, ReadyQueue, validateGraph, validateTask } from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from './types.ts';

const MAX_TIMER_DELAY = 2_147_483_647;

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const startedAt = performance.now();
    let timer: ReturnType<typeof setTimeout>;

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function wait(remaining: number) {
      timer = setTimeout(() => {
        const timeLeft = delay - (performance.now() - startedAt);
        if (timeLeft > 0) {
          wait(timeLeft);
        } else {
          finish();
        }
      }, Math.min(Math.ceil(remaining), MAX_TIMER_DELAY));
    }

    signal.addEventListener('abort', finish, { once: true });
    wait(delay);
  });
}

async function executeTask(
  task: TaskDefinition,
  signal: AbortSignal,
  dependencyValues: ReadonlyMap<string, unknown>,
  emit: (event: RunEvent) => void,
  onSettled: (result: TaskResult) => void,
): Promise<void> {
  const { id, retry } = task;
  let attempts = 0;

  function invoke(context: TaskContext): unknown {
    emit({ type: 'task:start', taskId: id, attempt: context.attempt });

    try {
      return task.run(context);
    } catch (error) {
      return Promise.reject(error);
    }
  }

  while (!signal.aborted) {
    attempts += 1;

    let value: unknown;

    try {
      value = await invoke({
        taskId: id,
        attempt: attempts,
        signal,
        results: new Map(dependencyValues),
      });
    } catch (error) {
      if (signal.aborted) {
        break;
      }

      if (attempts > (retry?.maxRetries ?? 0)) {
        onSettled({ id, status: 'failed', attempts, error });
        return;
      }

      emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
      await waitForRetry(retry?.delayMs ?? 0, signal);
      continue;
    }

    onSettled({ id, status: 'succeeded', attempts, value });
    return;
  }

  onSettled({ id, status: 'cancelled', attempts });
}

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<(event: RunEvent) => void>();
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal?: AbortSignal;

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Concurrency must be a positive integer or Infinity');
    }

    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Failure mode must be fail-fast or continue-on-error');
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTask(task, this.tasks);

    this.tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { maxRetries: task.retry.maxRetries, delayMs: task.retry.delayMs },
      run: task.run.bind(task),
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const registration = (event: RunEvent) => listener(event);
    this.listeners.add(registration);

    return () => {
      this.listeners.delete(registration);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const tasks = new Map(this.tasks);
    const results = new Map<string, TaskResult>();
    const order: string[] = [];

    if (tasks.size === 0) {
      return { succeeded: true, results, order };
    }

    const { remaining, dependents } = indexDependencies([...tasks.values()]);
    const pending = new Set(tasks.keys());
    const ready = new ReadyQueue();

    for (const [id, count] of remaining) {
      if (count === 0) {
        ready.add(id);
      }
    }

    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.signal !== undefined) {
      signals.push(this.signal);
    }
    if (signal !== undefined) {
      signals.push(signal);
    }

    const effectiveSignal = AbortSignal.any(signals);
    const completion = Promise.withResolvers<void>();
    let active = 0;
    let listenerFailure: { error: unknown } | undefined;

    const emit = (event: RunEvent) => {
      for (const listener of [...this.listeners]) {
        try {
          listener(event);
        } catch (error) {
          listenerFailure ??= { error };
          controller.abort();
        }
      }
    };

    function settle(result: TaskResult) {
      const { id, status, attempts } = result;
      results.set(id, result);

      if (status === 'failed' || status === 'succeeded') {
        order.push(id);
      }

      emit({ type: 'task:complete', taskId: id, status, attempts });

      if (results.size === tasks.size) {
        completion.resolve();
      }
    }

    function cancelPending() {
      for (const id of pending) {
        pending.delete(id);
        settle({ id, status: 'cancelled', attempts: 0 });
      }
    }

    function skipDependents(id: string) {
      const queue = [id];

      for (let index = 0; index < queue.length; index += 1) {
        for (const dependent of dependents.get(queue[index]!)!) {
          if (pending.delete(dependent)) {
            queue.push(dependent);
            settle({ id: dependent, status: 'skipped', attempts: 0 });
          }
        }
      }
    }

    const dispatch = () => {
      while (!effectiveSignal.aborted && active < this.concurrency) {
        const id = ready.take();
        if (id === undefined) {
          return;
        }

        pending.delete(id);
        active += 1;

        const task = tasks.get(id)!;
        const dependencyValues = new Map(
          task.deps?.map((dependency) => [dependency, results.get(dependency)!.value]),
        );

        void executeTask(task, effectiveSignal, dependencyValues, emit, onSettled);
      }
    };

    const onSettled = (result: TaskResult) => {
      active -= 1;
      settle(result);

      if (effectiveSignal.aborted) {
        return;
      }

      if (result.status === 'failed') {
        if (this.failureMode === 'fail-fast') {
          controller.abort();
          return;
        }

        skipDependents(result.id);
      }

      if (result.status === 'succeeded') {
        for (const dependent of dependents.get(result.id)!) {
          const count = remaining.get(dependent)! - 1;
          remaining.set(dependent, count);

          if (count === 0) {
            ready.add(dependent);
          }
        }
      }

      dispatch();
    };

    effectiveSignal.addEventListener('abort', cancelPending, { once: true });

    try {
      if (effectiveSignal.aborted) {
        cancelPending();
      } else {
        dispatch();
      }

      await completion.promise;

      if (listenerFailure !== undefined) {
        throw listenerFailure.error;
      }

      return {
        succeeded: [...results.values()].every(({ status }) => status === 'succeeded'),
        results,
        order,
      };
    } finally {
      effectiveSignal.removeEventListener('abort', cancelPending);
    }
  }
}
