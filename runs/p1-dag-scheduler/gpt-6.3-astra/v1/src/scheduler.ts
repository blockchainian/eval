import { InvalidConfigError } from './errors.ts';
import { validateGraph } from './graph.ts';
import { executeGraph } from './execution.ts';
import { validateTask } from './validation.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';

type Listener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly listeners = new Set<Listener>();
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal?: AbortSignal;

  constructor({ concurrency = Infinity, failureMode = 'fail-fast', signal }: SchedulerOptions = {}) {
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError('concurrency', 'Expected a positive integer or Infinity');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', 'Expected fail-fast or continue-on-error');
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTask(task, this.tasks);

    this.tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: task.run,
    });
    return this;
  }

  onEvent(listener: Listener): () => void {
    const registration: Listener = event => listener(event);
    this.listeners.add(registration);

    return () => {
      this.listeners.delete(registration);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const signals = [this.signal, signal].filter((s): s is AbortSignal => s !== undefined);
    return executeGraph(new Map(this.tasks), this.concurrency, this.failureMode, signals, event => {
      for (const listener of [...this.listeners]) {
        listener(event);
      }
    });
  }
}
