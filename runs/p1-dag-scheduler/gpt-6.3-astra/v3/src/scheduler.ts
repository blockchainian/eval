import { InvalidConfigError } from './errors.ts';
import { validateGraph, validateTask } from './graph.ts';
import { runTasks } from './run.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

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
      retry: task.retry && { maxRetries: task.retry.maxRetries, delayMs: task.retry.delayMs },
      run: task.run.bind(task),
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
    for (const listener of [...this.listeners.values()]) {
      try {
        listener(event);
      } catch {
        // Observers cannot change a task's outcome by throwing.
      }
    }
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();
    const signals = [this.signal, signal].filter(source => source !== undefined);
    return runTasks(new Map(this.tasks), this.concurrency, this.failureMode, signals, this.emit.bind(this));
  }
}
