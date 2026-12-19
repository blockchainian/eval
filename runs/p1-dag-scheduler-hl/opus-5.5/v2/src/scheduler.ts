import { ConfigurationError } from './errors.ts';
import { topologicalOrder } from './graph.ts';
import { executeRun } from './run.ts';
import type {
  FailureMode,
  RunOptions,
  RunSummary,
  SchedulerEvent,
  SchedulerListener,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

const FAILURE_MODES: readonly FailureMode[] = ['fail-fast', 'continue-on-error'];

/** Runs a reusable task graph; every `run()` is an independent execution. */
export class Scheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Set<SchedulerListener>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.#tasks = [...tasks];
    this.#options = { ...options };
  }

  /**
   * Validates the configuration and graph, then executes it.
   * Rejects with a `ValidationError` before invoking any task if anything is invalid.
   */
  async run(options: RunOptions = {}): Promise<RunSummary> {
    const concurrency = this.#options.concurrency ?? Infinity;
    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new ConfigurationError('concurrency', `must be Infinity or an integer >= 1, got ${String(concurrency)}`);
    }

    const failureMode = this.#options.failureMode ?? 'fail-fast';
    if (!FAILURE_MODES.includes(failureMode)) {
      throw new ConfigurationError('failureMode', `must be one of ${FAILURE_MODES.join(', ')}, got ${String(failureMode)}`);
    }

    const order = topologicalOrder(this.#tasks);
    const signals = [this.#options.signal, options.signal].filter((signal) => signal !== undefined);
    return executeRun(this.#tasks, order, {
      concurrency,
      failureMode,
      signals,
      emit: (event) => this.#emit(event),
    });
  }

  /** Delivers lifecycle events synchronously; the returned function unsubscribes and is idempotent. */
  subscribe(listener: SchedulerListener): () => void {
    const subscription: SchedulerListener = (event) => listener(event);
    this.#listeners.add(subscription);
    return () => {
      this.#listeners.delete(subscription);
    };
  }

  #emit(event: SchedulerEvent): void {
    for (const listener of [...this.#listeners]) {
      listener(event);
    }
  }
}
