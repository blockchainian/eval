import { InvalidConfigError } from './errors.ts';
import { validateGraph, validateTask } from './graph.ts';
import { TaskGraph } from './task-graph.ts';
import type {
  FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition, TaskResult,
} from './types.ts';

type EventListener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly tasksById = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<EventListener>();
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
    validateTask(task, this.tasksById);
    this.tasksById.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: task.run,
    });
    return this;
  }

  onEvent(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  validate(): void {
    validateGraph([...this.tasksById.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();
    const pendingById = new Map(this.tasksById);
    const graph = new TaskGraph([...pendingById.values()]);
    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.signal) {
      signals.push(this.signal);
    }
    if (signal) {
      signals.push(signal);
    }
    const runSignal = AbortSignal.any(signals);
    const results = new Map<string, TaskResult>();
    const order: string[] = [];
    let activeCount = 0;

    const completeTask = (result: TaskResult) => {
      const { id, status, attempts } = result;
      results.set(id, result);
      if (status === 'succeeded' || status === 'failed') {
        order.push(id);
      }
      this.emitEvent({ type: 'task:complete', taskId: id, status, attempts });
    };

    const cancelPending = () => {
      for (const id of pendingById.keys()) {
        pendingById.delete(id);
        completeTask({ id, status: 'cancelled', attempts: 0 });
      }
    };

    const skipDependents = (failedId: string) => {
      const queue = [failedId];
      for (const id of queue) {
        for (const dependentId of graph.dependentsById.get(id)!) {
          if (pendingById.delete(dependentId)) {
            queue.push(dependentId);
            completeTask({ id: dependentId, status: 'skipped', attempts: 0 });
          }
        }
      }
    };

    if (runSignal.aborted) {
      cancelPending();
    } else {
      runSignal.addEventListener('abort', cancelPending, { once: true });
    }

    await new Promise<void>((resolve) => {
      const dispatch = () => {
        while (!runSignal.aborted && activeCount < this.concurrency) {
          const id = graph.takeReady();
          if (id === undefined) {
            break;
          }
          const task = pendingById.get(id)!;
          pendingById.delete(id);
          activeCount++;

          this.executeTask(task, results, runSignal, controller).then((result) => {
            activeCount--;
            completeTask(result);
            if (!runSignal.aborted) {
              if (result.status === 'succeeded') {
                graph.releaseDependents(id);
              } else if (result.status === 'failed') {
                skipDependents(id);
              }
            }
            dispatch();
          });
        }
        if (activeCount === 0) {
          resolve();
        }
      };
      dispatch();
    });

    runSignal.removeEventListener('abort', cancelPending);
    const succeeded = [...results.values()].every(result => result.status === 'succeeded');
    return { succeeded, results, order };
  }

  private async executeTask(
    task: TaskDefinition,
    results: ReadonlyMap<string, TaskResult>,
    signal: AbortSignal,
    controller: AbortController,
  ): Promise<TaskResult> {
    const { id, deps = [], retry, run } = task;
    let attempts = 0;
    while (!signal.aborted) {
      const dependencyResults = new Map<string, unknown>();
      for (const depId of deps) {
        dependencyResults.set(depId, results.get(depId)!.value);
      }
      const attempt = attempts + 1;
      this.emitEvent({ type: 'task:start', taskId: id, attempt });
      if (signal.aborted) {
        break;
      }
      attempts = attempt;
      try {
        const value = await run({ taskId: id, attempt, signal, results: dependencyResults });
        return { id, status: 'succeeded', attempts, value };
      } catch (error) {
        if (signal.aborted) {
          break;
        }
        if (!retry || attempt > retry.maxRetries) {
          // Stop dispatch immediately, even when run() throws synchronously.
          if (this.failureMode === 'fail-fast') {
            controller.abort();
          }
          return { id, status: 'failed', attempts, error };
        }
        this.emitEvent({ type: 'task:retry', taskId: id, attempt, error });
        await waitForRetry(retry.delayMs ?? 0, signal);
      }
    }
    return { id, status: 'cancelled', attempts };
  }

  private emitEvent(event: RunEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // Observer failures must not change the task outcome.
      }
    }
  }
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  // Node clamps timeouts larger than a signed 32-bit integer to 1 ms.
  do {
    if (signal.aborted) {
      return;
    }
    const interval = Math.min(delayMs, 2_147_483_647);
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, interval);
      signal.addEventListener('abort', finish, { once: true });

      function finish() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      }
    });
    delayMs -= interval;
  } while (delayMs > 0);
}
