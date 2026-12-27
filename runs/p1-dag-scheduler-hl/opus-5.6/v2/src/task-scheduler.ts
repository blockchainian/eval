import { InvalidConfigurationError } from './errors.ts';
import { TaskGraphExecution } from './task-graph-execution.ts';
import { buildTaskGraph } from './task-graph.ts';
import type {
  FailureMode,
  TaskDefinition,
  TaskLifecycleEvent,
  TaskLifecycleListener,
  TaskRunOptions,
  TaskRunSummary,
  TaskSchedulerOptions,
} from './types.ts';

/** Runs task graphs; every run is independent, so runs may repeat or overlap. */
export class TaskScheduler {
  private readonly concurrencyLimit: number;
  private readonly failureMode: FailureMode;
  private readonly signal: AbortSignal | undefined;
  private readonly subscriptions = new Set<{ readonly listener: TaskLifecycleListener }>();

  constructor(options: TaskSchedulerOptions = {}) {
    const { concurrencyLimit = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrencyLimit !== Infinity && (!Number.isInteger(concurrencyLimit) || concurrencyLimit < 1)) {
      throw new InvalidConfigurationError('concurrencyLimit', 'must be Infinity or an integer >= 1');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigurationError('failureMode', "must be 'fail-fast' or 'continue-on-error'");
    }

    this.concurrencyLimit = concurrencyLimit;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  /**
   * Resolves once every task has reached a terminal status; task failures are reported in the summary.
   * Rejects with a `TaskValidationError` when the graph is invalid.
   */
  async run(taskDefinitions: readonly TaskDefinition[], runOptions: TaskRunOptions = {}): Promise<TaskRunSummary> {
    const taskGraph = buildTaskGraph(taskDefinitions);
    const externalSignals = [this.signal, runOptions.signal].filter((signal) => signal !== undefined);

    const execution = new TaskGraphExecution({
      taskGraph,
      concurrencyLimit: this.concurrencyLimit,
      failureMode: this.failureMode,
      externalSignals,
      notifyListeners: (event) => this.notifyListeners(event),
    });
    return execution.run();
  }

  /**
   * Delivers the events of all runs synchronously. Errors thrown by a listener are ignored.
   * Returns a function that ends the subscription and is safe to call repeatedly.
   */
  subscribe(listener: TaskLifecycleListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  private notifyListeners(event: TaskLifecycleEvent): void {
    // Iterate a copy so that listeners added during delivery only receive later events.
    for (const subscription of [...this.subscriptions]) {
      if (!this.subscriptions.has(subscription)) {
        continue;
      }

      try {
        subscription.listener(event);
      } catch {
        // A faulty listener must not affect the run or the other listeners.
      }
    }
  }
}
