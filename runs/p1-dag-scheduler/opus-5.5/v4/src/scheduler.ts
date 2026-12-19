import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { topologicalSort, validateGraph, validateTask } from './graph.ts';
import { TaskRun } from './run.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

type EventListener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal: AbortSignal | undefined;
  private readonly tasks = new Map<string, TaskDefinition>();
  /** Each registration gets its own entry so registering one listener twice unsubscribes independently. */
  private readonly listeners = new Set<{ readonly listener: EventListener }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', "failureMode must be 'fail-fast' or 'continue-on-error'");
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTask(task);
    if (this.tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    this.tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps ?? [])],
      retry: task.retry,
      run: (ctx) => task.run(ctx),
    });
    return this;
  }

  onEvent(listener: EventListener): () => void {
    const entry = { listener };
    this.listeners.add(entry);
    return () => {
      this.listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const order = topologicalSort([...this.tasks.values()]);
    const signals = [this.signal, signal].filter((s): s is AbortSignal => s !== undefined);

    return new TaskRun({
      tasks: this.tasks,
      order,
      concurrency: this.concurrency,
      failureMode: this.failureMode,
      signals,
      emit: (event) => this.emit(event),
    }).start();
  }

  private emit(event: RunEvent): void {
    for (const { listener } of [...this.listeners]) {
      listener(event);
    }
  }
}
