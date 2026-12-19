import { buildGraph, validateTask } from './dependencies.ts';
import { InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import type {
  FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition, TaskResult,
} from './types.ts';

// Node treats longer timeouts as a one-millisecond delay.
const maxTimeout = 2 ** 31 - 1;

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      if (delayMs > maxTimeout) {
        delayMs -= maxTimeout;
        timer = setTimeout(schedule, maxTimeout);
      } else {
        timer = setTimeout(finish, Math.ceil(delayMs));
      }
    }

    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    schedule();
    signal.addEventListener('abort', finish, { once: true });
  });
}

function dispatchTasks(
  concurrency: number,
  takeReady: () => TaskDefinition | undefined,
  execute: (task: TaskDefinition) => Promise<void>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let active = 0;
    function dispatch() {
      while (active < concurrency) {
        const task = takeReady();
        if (!task) {
          break;
        }

        active++;
        execute(task).then(() => {
          active--;
          dispatch();
        }, reject);
      }

      if (active === 0) {
        resolve();
      }
    }

    dispatch();
  });
}

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly subscriptions = new Set<{ listener: (event: RunEvent) => void }>();
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal?: AbortSignal;

  constructor({ concurrency = Infinity, failureMode = 'fail-fast', signal }: SchedulerOptions = {}) {
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Expected a positive integer or Infinity');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Expected fail-fast or continue-on-error');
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
      retry: task.retry && { ...task.retry },
      run: task.run,
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  private emit(event: RunEvent): void {
    for (const { listener } of this.subscriptions) {
      listener(event);
    }
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(external?: AbortSignal): Promise<RunSummary> {
    this.validate();
    const pending = new Map(this.tasks);
    const { ready, dependents, releaseDependents } = buildGraph([...pending.values()]);
    const results = new Map<string, TaskResult>();
    const order: string[] = [];
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, this.signal, external]
      .filter((source): source is AbortSignal => source !== undefined));

    const complete = (result: TaskResult) => {
      const { id, status, attempts } = result;
      results.set(id, result);
      if (status === 'succeeded' || status === 'failed') {
        order.push(id);
      }
      this.emit({ type: 'task:complete', taskId: id, status, attempts });
    };

    const cancelPending = () => {
      for (const id of pending.keys()) {
        pending.delete(id);
        complete({ id, status: 'cancelled', attempts: 0 });
      }
    };

    const skipDependents = (failed: string) => {
      const queue = [failed];
      for (const id of queue) {
        for (const child of dependents.get(id)!) {
          if (pending.delete(child)) {
            queue.push(child);
            complete({ id: child, status: 'skipped', attempts: 0 });
          }
        }
      }
    };

    const execute = async (task: TaskDefinition) => {
      const { id, deps = [], retry } = task;
      let attempts = 0;
      while (!signal.aborted) {
        const inputs = new Map(deps.map(dep => [dep, results.get(dep)!.value]));
        attempts++;
        this.emit({ type: 'task:start', taskId: id, attempt: attempts });
        let value: unknown;
        try {
          value = await task.run({ taskId: id, attempt: attempts, signal, results: inputs });
        } catch (error) {
          if (signal.aborted) {
            break;
          }
          if (retry && attempts <= retry.maxRetries) {
            this.emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
            if (!signal.aborted) {
              await waitForRetry(retry.delayMs ?? 0, signal);
            }
            continue;
          }

          if (this.failureMode === 'fail-fast') {
            controller.abort();
          }
          complete({ id, status: 'failed', attempts, error });
          if (this.failureMode === 'continue-on-error') {
            skipDependents(id);
          }
          return;
        }

        complete({ id, status: 'succeeded', attempts, value });
        releaseDependents(id);
        return;
      }
      complete({ id, status: 'cancelled', attempts });
    };

    function takeReady() {
      if (signal.aborted || !ready.size) {
        return undefined;
      }

      const id = ready.pop()!;
      const task = pending.get(id);
      pending.delete(id);
      return task;
    }

    if (signal.aborted) {
      cancelPending();
    } else {
      signal.addEventListener('abort', cancelPending, { once: true });
      try {
        await dispatchTasks(this.concurrency, takeReady, execute);
      } finally {
        signal.removeEventListener('abort', cancelPending);
      }
    }

    return {
      succeeded: [...results.values()].every(result => result.status === 'succeeded'),
      results,
      order,
    };
  }
}
