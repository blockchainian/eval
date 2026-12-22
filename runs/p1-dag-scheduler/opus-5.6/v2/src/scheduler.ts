import { DagRun } from './dag-run.ts';
import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import { validateRetryPolicy, validateTaskId } from './task-validation.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

interface EventSubscription {
  readonly listener: (event: RunEvent) => void;
}

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, TaskDefinition>();
  readonly #subscriptions = new Set<EventSubscription>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or an integer >= 1');
    }

    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        "failureMode must be 'fail-fast' or 'continue-on-error'",
      );
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    const { id, deps, retry } = task;
    validateTaskId(id);

    if (this.#tasks.has(id)) {
      throw new DuplicateTaskError(id);
    }

    validateRetryPolicy(id, retry);

    // Copy the definition so later changes by the caller cannot bypass validation.
    this.#tasks.set(id, {
      id,
      deps: [...new Set(deps)],
      retry: retry && { maxRetries: retry.maxRetries, delayMs: retry.delayMs },
      run: (ctx) => task.run(ctx),
    });

    return this;
  }

  /** Errors thrown by the listener are ignored so that observers cannot affect a run. */
  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription: EventSubscription = { listener };
    this.#subscriptions.add(subscription);

    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const externalSignals = [this.#signal, signal].filter(
      (externalSignal) => externalSignal !== undefined,
    );

    const dagRun = new DagRun({
      tasks: [...this.#tasks.values()],
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      externalSignals,
      emitEvent: (event) => this.#emitEvent(event),
    });

    return dagRun.execute();
  }

  #emitEvent(event: RunEvent): void {
    // Iterate over a copy because listeners may subscribe or unsubscribe while being notified.
    for (const subscription of [...this.#subscriptions]) {
      if (!this.#subscriptions.has(subscription)) {
        continue;
      }

      try {
        subscription.listener(event);
      } catch {
        // Ignored: see onEvent().
      }
    }
  }
}
