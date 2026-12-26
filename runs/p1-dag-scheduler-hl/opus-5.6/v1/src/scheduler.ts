import { InvalidConfigurationError } from './errors.ts';
import { TaskGraph } from './graph.ts';
import { GraphRun } from './graph-run.ts';
import type {
  ExecutionSummary,
  FailureMode,
  LifecycleEvent,
  LifecycleListener,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

/** Runs a graph of dependent tasks; one scheduler can run its graph any number of times. */
export class DagScheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #subscriptions = new Set<{ readonly listener: LifecycleListener }>();
  #validatedGraph: TaskGraph | undefined;

  /** Copies the definitions; validation happens in `getTopologicalOrder` and `run`. */
  constructor(tasks: Iterable<TaskDefinition>, options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    this.#tasks = Array.from(tasks, copyTaskDefinition);
    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  /**
   * Returns every task ID after its dependencies, smallest ID first among ties.
   * Throws a `GraphValidationError` when the graph or configuration is invalid.
   */
  getTopologicalOrder(): string[] {
    return [...this.#validateGraph().topologicalOrder];
  }

  /** Rejects with a `GraphValidationError` before any task starts; task failures only show in the summary. */
  async run(options: RunOptions = {}): Promise<ExecutionSummary> {
    const graphRun = new GraphRun({
      graph: this.#validateGraph(),
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      cancellationSignals: [this.#signal, options.signal].filter((signal) => signal !== undefined),
      notify: (event) => this.#notify(event),
    });

    return graphRun.execute();
  }

  /** Returns an idempotent function that ends this subscription. */
  subscribe(listener: LifecycleListener): () => void {
    const subscription = { listener };
    this.#subscriptions.add(subscription);

    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  #validateGraph(): TaskGraph {
    if (this.#validatedGraph === undefined) {
      validateConcurrency(this.#concurrency);
      validateFailureMode(this.#failureMode);
      this.#validatedGraph = new TaskGraph(this.#tasks);
    }

    return this.#validatedGraph;
  }

  #notify(event: LifecycleEvent): void {
    // Iterate over a copy: a listener may subscribe or unsubscribe during delivery.
    for (const subscription of [...this.#subscriptions]) {
      if (!this.#subscriptions.has(subscription)) {
        continue;
      }

      try {
        subscription.listener(event);
      } catch {
        // A faulty observer must not affect the run or the other listeners.
      }
    }
  }
}

function copyTaskDefinition(task: TaskDefinition): TaskDefinition {
  return {
    id: task.id,
    dependencies: [...(task.dependencies ?? [])],
    retry: task.retry && { ...task.retry },
    run: task.run,
  };
}

function validateConcurrency(concurrency: number): void {
  const isPositiveInteger = Number.isInteger(concurrency) && concurrency >= 1;

  if (concurrency !== Infinity && !isPositiveInteger) {
    throw new InvalidConfigurationError('concurrency', 'must be Infinity or an integer >= 1');
  }
}

function validateFailureMode(failureMode: FailureMode): void {
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigurationError('failureMode', 'must be "fail-fast" or "continue-on-error"');
  }
}
