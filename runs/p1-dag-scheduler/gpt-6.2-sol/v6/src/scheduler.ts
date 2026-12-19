import { InvalidConfigError } from './errors.ts';
import { validateGraph, validateTask } from './graph.ts';
import { executeRun } from './run.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

export class DagScheduler {
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #listeners = new Set<{ listener: (event: RunEvent) => void }>();
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;

  constructor({ concurrency = Infinity, failureMode = 'fail-fast', signal }: SchedulerOptions = {}) {
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Must be a positive integer or Infinity');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Must be fail-fast or continue-on-error');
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
      deps: deps === undefined ? undefined : [...new Set(deps)],
      retry: retry === undefined ? undefined : { maxRetries: retry.maxRetries, delayMs: retry.delayMs },
      run,
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = { listener };
    this.#listeners.add(subscription);
    return () => {
      this.#listeners.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const signals = [this.#signal, signal].filter((source) => source !== undefined);
    return executeRun(new Map(this.#tasks), this.#concurrency, this.#failureMode, signals, (event) => {
      for (const { listener } of [...this.#listeners]) {
        listener(event);
      }
    });
  }
}
