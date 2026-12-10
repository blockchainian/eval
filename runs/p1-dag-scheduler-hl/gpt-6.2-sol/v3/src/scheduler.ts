import { execute } from './execution.ts';
import { validateGraph } from './graph.ts';
import type { LifecycleEvent, LifecycleListener, RunOptions, RunSummary, SchedulerOptions, Task } from './types.ts';

export class TaskScheduler {
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;
  private readonly subscriptions = new Set<{ listener: LifecycleListener }>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): readonly string[] {
    return validateGraph(this.tasks, this.options).order;
  }

  subscribe(listener: LifecycleListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  async run(options: RunOptions = {}): Promise<RunSummary> {
    const graph = validateGraph(this.tasks, this.options);
    const signals = [this.options.signal, options.signal].filter((signal) => signal !== undefined);

    return execute(graph, signals, (event: LifecycleEvent) => {
      Object.freeze(event);
      for (const { listener } of [...this.subscriptions]) {
        try {
          listener(event);
        } catch {
          // A subscriber cannot interrupt a task transition or hide events from other subscribers.
        }
      }
    });
  }
}
