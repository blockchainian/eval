import { InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import { runTasks } from './run.ts';
import { validateTask } from './task-config.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<{ listener: (event: RunEvent) => void }>();
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal?: AbortSignal;

  constructor({ concurrency = Infinity, failureMode = 'fail-fast', signal }: SchedulerOptions = {}) {
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Concurrency must be a positive integer or Infinity');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Unknown failure mode');
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTask(task, this.tasks);
    const { id, deps, retry, run } = task;
    this.tasks.set(id, { ...task, id, deps: [...new Set(deps)], retry: retry && { ...retry }, run });
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const subscription = { listener };
    this.listeners.add(subscription);
    return () => { this.listeners.delete(subscription); };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    return runTasks(new Map(this.tasks), this.concurrency, this.failureMode, [this.signal, signal], (event) => {
      for (const { listener } of [...this.listeners]) {
        try {
          listener(event);
        } catch {
          // Observers cannot interrupt execution or settlement.
        }
      }
    });
  }
}
