import { InvalidConfigurationError } from './errors.ts';
import { GraphExecution } from './graph-execution.ts';
import { LifecycleNotifier } from './lifecycle-notifier.ts';
import { buildTaskGraph } from './task-graph.ts';
import type { TaskGraph } from './task-graph.ts';
import type {
  ExecutionSummary,
  FailureMode,
  LifecycleListener,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

/**
 * Runs a graph of tasks in dependency order. Each call to `run` is independent.
 *
 * The constructor never throws on invalid input: `validate`, `getTopologicalOrder`
 * and `run` report it as a SchedulerValidationError.
 */
export class TaskScheduler {
  readonly #definitions: readonly TaskDefinition[];
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #notifier = new LifecycleNotifier();

  constructor(definitions: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.#definitions = definitions.map(copyDefinition);
    this.#concurrency = options.concurrency === undefined ? Infinity : options.concurrency;
    this.#failureMode = options.failureMode === undefined ? 'fail-fast' : options.failureMode;
    this.#signal = options.signal;
  }

  /** Throws a SchedulerValidationError if the options or the task graph are invalid. */
  validate(): void {
    this.#buildValidGraph();
  }

  /** Orders dependencies before dependents, taking the smallest available ID first. */
  getTopologicalOrder(): string[] {
    return [...this.#buildValidGraph().topologicalOrder];
  }

  /**
   * Subscribes to the events of every run and returns a function that unsubscribes.
   * Errors thrown by the listener are ignored.
   */
  subscribe(listener: LifecycleListener): () => void {
    return this.#notifier.subscribe(listener);
  }

  /** Resolves once every task has settled; task failures are reported in the summary. */
  async run(options: RunOptions = {}): Promise<ExecutionSummary> {
    const graph = this.#buildValidGraph();
    const cancellationSignals = [this.#signal, options.signal].filter(
      (signal) => signal !== undefined,
    );

    const execution = new GraphExecution(graph, {
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      cancellationSignals,
      notifier: this.#notifier,
    });

    return execution.execute();
  }

  #buildValidGraph(): TaskGraph {
    const isValidConcurrency =
      this.#concurrency === Infinity ||
      (Number.isInteger(this.#concurrency) && this.#concurrency >= 1);

    if (!isValidConcurrency) {
      throw new InvalidConfigurationError('concurrency', 'must be Infinity or an integer >= 1');
    }

    if (this.#failureMode !== 'fail-fast' && this.#failureMode !== 'continue-on-error') {
      throw new InvalidConfigurationError(
        'failureMode',
        "must be 'fail-fast' or 'continue-on-error'",
      );
    }

    return buildTaskGraph(this.#definitions);
  }
}

/** Isolates the scheduler from later changes to the caller's definition. */
function copyDefinition(definition: TaskDefinition): TaskDefinition {
  return {
    id: definition.id,
    dependencies: [...(definition.dependencies ?? [])],
    retry: definition.retry === undefined ? undefined : { ...definition.retry },
    run: (context) => definition.run(context),
  };
}
