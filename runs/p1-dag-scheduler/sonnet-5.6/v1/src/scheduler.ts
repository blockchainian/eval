import { DagRun } from './dag-run.ts';
import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import { checkRetryPolicy, checkTaskId } from './task-checks.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal: AbortSignal | undefined;
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly subscriptions = new Set<{ listener: (event: RunEvent) => void }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;
    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'failureMode must be "fail-fast" or "continue-on-error"');
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    checkTaskId(task.id);
    if (this.tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    checkRetryPolicy(task);

    // Copy so later changes to the caller's object cannot bypass validation
    this.tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: task.run.bind(task),
    });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const dagRun = new DagRun([...this.tasks.values()], {
      concurrency: this.concurrency,
      failureMode: this.failureMode,
      externalSignals: [this.signal, signal].filter((candidate) => candidate !== undefined),
      emit: (event) => this.emit(event),
    });
    return dagRun.execute();
  }

  private emit(event: RunEvent): void {
    for (const { listener } of [...this.subscriptions]) {
      try {
        listener(event);
      } catch {
        // A failing listener must not disturb the run or the other listeners
      }
    }
  }
}
