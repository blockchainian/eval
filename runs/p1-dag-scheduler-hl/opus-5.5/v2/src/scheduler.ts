import { InvalidConfigError } from './errors.ts';
import { executeRun } from './execution.ts';
import { buildGraph, type Graph } from './graph.ts';
import type {
  FailureMode,
  RunOptions,
  RunResult,
  SchedulerListener,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

const FAILURE_MODES: readonly FailureMode[] = ['fail-fast', 'continue-on-error'];

/**
 * Runs a DAG of tasks. The constructor never throws: validation happens in
 * `topologicalOrder()` (throws) and `run()` (rejects), so an invalid graph
 * always fails with its ValidationError before any task executes.
 */
export class DagScheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Set<{ readonly listener: SchedulerListener }>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.#tasks = [...tasks];
    this.#options = { ...options };
  }

  /** Validates the configuration and returns the deterministic topological order. */
  topologicalOrder(): string[] {
    return [...this.#validate().graph.order];
  }

  async run(options: RunOptions = {}): Promise<RunResult> {
    const { graph, concurrency, failureMode } = this.#validate();

    const signals = [this.#options.signal, options.signal].filter((s) => s !== undefined);

    return executeRun(graph, { concurrency, failureMode, signals }, (event) => {
      for (const entry of [...this.#listeners]) {
        entry.listener(event);
      }
    });
  }

  /** Subscribes to lifecycle events; the returned function unsubscribes idempotently. */
  subscribe(listener: SchedulerListener): () => void {
    const entry = { listener };
    this.#listeners.add(entry);

    return () => {
      this.#listeners.delete(entry);
    };
  }

  #validate(): { graph: Graph; concurrency: number; failureMode: FailureMode } {
    const { concurrency = Infinity, failureMode = 'fail-fast' } = this.#options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', concurrency);
    }

    if (!FAILURE_MODES.includes(failureMode)) {
      throw new InvalidConfigError('failureMode', failureMode);
    }

    return { graph: buildGraph(this.#tasks), concurrency, failureMode };
  }
}
