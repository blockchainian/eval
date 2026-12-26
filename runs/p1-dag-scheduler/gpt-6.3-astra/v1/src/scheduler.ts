import { validateTask } from './dependencies.ts';
import { InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import { runGraph } from './run.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

type Listener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<Listener>();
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
    const { id, retry, deps, run } = task;
    const definition = {
      id,
      deps: [...new Set(deps)],
      retry: retry && { maxRetries: retry.maxRetries, delayMs: retry.delayMs },
      run,
    };
    validateTask(definition, this.tasks);
    this.tasks.set(id, definition);
    return this;
  }

  onEvent(listener: Listener): () => void {
    const subscription: Listener = event => listener(event);
    this.listeners.add(subscription);
    return () => {
      this.listeners.delete(subscription);
    };
  }

  private emit(event: RunEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // Observer failures must not affect task outcomes or other subscribers.
      }
    }
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const signals = [this.signal, signal].filter(source => source !== undefined);
    return runGraph(new Map(this.tasks), this.concurrency, this.failureMode, signals, event => this.emit(event));
  }
}
