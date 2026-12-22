import { InvalidConfigurationError } from './errors.ts';
import { GraphExecution } from './graph-execution.ts';
import type { ExecutionSummary, FailureMode } from './graph-execution.ts';
import { LifecycleEventPublisher } from './lifecycle-events.ts';
import type { LifecycleListener } from './lifecycle-events.ts';
import { buildTaskGraph } from './task-graph.ts';
import type { TaskDefinition, TaskGraph } from './task-graph.ts';

export interface DagSchedulerOptions {
  /** Maximum number of active tasks: a positive integer or Infinity, which is the default. */
  readonly concurrency?: number;
  /** Defaults to 'fail-fast'. */
  readonly failureMode?: FailureMode;
  /** Cancels every run of this scheduler. */
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  /** Cancels this run only. */
  readonly signal?: AbortSignal;
}

export class DagScheduler {
  readonly #definitions: readonly TaskDefinition[];
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #eventPublisher = new LifecycleEventPublisher();

  /** Does not validate; invalid input is reported by `getTopologicalOrder` and `run`. */
  constructor(definitions: readonly TaskDefinition[], options: DagSchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;
    this.#definitions = [...definitions];
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  /**
   * Validates the configuration and graph, then returns every task ID with dependencies first
   * and ties broken lexicographically. Throws a `GraphValidationError` on invalid input.
   */
  getTopologicalOrder(): string[] {
    return [...this.#validateAndBuildGraph().topologicalOrder];
  }

  /**
   * Starts an independent execution. Rejects with a `GraphValidationError` on invalid input;
   * task failures and cancellation are reported in the summary instead.
   */
  async run({ signal }: RunOptions = {}): Promise<ExecutionSummary> {
    const graph = this.#validateAndBuildGraph();
    const execution = new GraphExecution(graph, {
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      externalSignals: [this.#signal, signal].filter((candidate) => candidate !== undefined),
      eventPublisher: this.#eventPublisher,
    });
    return execution.execute();
  }

  /** Subscribes to events from every run and returns an idempotent unsubscribe function. */
  subscribe(listener: LifecycleListener): () => void {
    return this.#eventPublisher.subscribe(listener);
  }

  #validateAndBuildGraph(): TaskGraph {
    const isValidConcurrency =
      this.#concurrency === Infinity || (Number.isInteger(this.#concurrency) && this.#concurrency >= 1);
    if (!isValidConcurrency) {
      throw new InvalidConfigurationError('concurrency', 'must be Infinity or an integer >= 1');
    }
    if (this.#failureMode !== 'fail-fast' && this.#failureMode !== 'continue-on-error') {
      throw new InvalidConfigurationError('failureMode', "must be 'fail-fast' or 'continue-on-error'");
    }

    return buildTaskGraph(this.#definitions);
  }
}
