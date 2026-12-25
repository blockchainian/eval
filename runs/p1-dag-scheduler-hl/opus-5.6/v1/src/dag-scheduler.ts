import { InvalidConfigurationError } from './errors.ts';
import { GraphRun } from './graph-run.ts';
import { LifecycleNotifier } from './lifecycle-notifier.ts';
import { buildTaskGraph, type TaskGraph } from './task-graph.ts';
import type {
  FailureMode,
  LifecycleListener,
  RunOptions,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

/** A validated, reusable task graph. Every run is independent. */
export class DagScheduler {
  readonly #graph: TaskGraph;
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #notifier = new LifecycleNotifier();

  /** Throws a SchedulerValidationError if the options or the task graph are invalid. */
  constructor(tasks: Iterable<TaskDefinition>, options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;
    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigurationError('concurrency', 'must be Infinity or an integer >= 1');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigurationError(
        'failureMode',
        'must be "fail-fast" or "continue-on-error"',
      );
    }

    this.#graph = buildTaskGraph(tasks);
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  /** Dependencies come before dependents; ties go to the lexicographically smallest ID. */
  getTopologicalOrder(): string[] {
    return [...this.#graph.topologicalOrder];
  }

  /**
   * Subscribes to the events of all runs and returns an idempotent unsubscribe function.
   * Errors thrown by the listener are ignored.
   */
  subscribe(listener: LifecycleListener): () => void {
    return this.#notifier.subscribe(listener);
  }

  /** Resolves once every task has settled. Task failures are reported in the summary, not thrown. */
  run(options: RunOptions = {}): Promise<RunSummary> {
    const cancellationSignals = [this.#signal, options.signal].filter(
      (signal) => signal !== undefined,
    );
    const graphRun = new GraphRun(
      this.#graph,
      { concurrency: this.#concurrency, failureMode: this.#failureMode, cancellationSignals },
      this.#notifier,
    );
    return graphRun.execute();
  }
}
