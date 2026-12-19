import { InvalidConfigError } from './errors.ts';
import { executeTask } from './execution.ts';
import { buildGraph, validateGraph } from './graph.ts';
import { validateTask } from './validation.ts';
import type {
  FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition, TaskResult,
} from './types.ts';

type Listener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Map<symbol, Listener>();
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

  onEvent(listener: Listener): () => void {
    const subscription = Symbol();
    this.listeners.set(subscription, listener);
    return () => {
      this.listeners.delete(subscription);
    };
  }

  private emit(event: RunEvent): void {
    for (const listener of this.listeners.values()) {
      listener(event);
    }
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const pending = new Map(this.tasks);
    const { release, dependents, ready } = buildGraph([...pending.values()]);
    const controller = new AbortController();
    const signals = [controller.signal, this.signal, signal];
    const combined = AbortSignal.any(signals.filter((s): s is AbortSignal => s !== undefined));
    const results = new Map<string, TaskResult>();
    const order: string[] = [];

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
      for (const parent of queue) {
        for (const id of dependents.get(parent) ?? []) {
          if (pending.delete(id)) {
            complete({ id, status: 'skipped', attempts: 0 });
            queue.push(id);
          }
        }
      }
    };

    const settle = (result: TaskResult) => {
      complete(result);
      if (result.status === 'succeeded') {
        release(result.id);
      } else if (result.status === 'failed') {
        if (this.failureMode === 'fail-fast') {
          controller.abort();
        } else {
          skipDependents(result.id);
        }
      }
    };

    if (combined.aborted) {
      cancelPending();
    } else {
      combined.addEventListener('abort', cancelPending, { once: true });
    }

    try {
      await new Promise<void>((resolve, reject) => {
        let active = 0;
        const dispatch = () => {
          while (!combined.aborted && active < this.concurrency) {
            const id = ready.take();
            if (id === undefined) {
              break;
            }

            const task = pending.get(id)!;
            pending.delete(id);
            active++;
            executeTask(task, combined, results, event => this.emit(event), settle).then(() => {
              active--;
              dispatch();
            }, reject);
          }
          if (active === 0) {
            resolve();
          }
        };
        dispatch();
      });
    } finally {
      combined.removeEventListener('abort', cancelPending);
    }

    const succeeded = [...results.values()].every(result => result.status === 'succeeded');
    return { succeeded, results, order };
  }
}
