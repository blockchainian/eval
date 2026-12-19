import { executeGraph } from './execution.ts';
import { buildGraph } from './graph.ts';
import type { RunOptions, RunSummary, SchedulerOptions, Task, TaskEvent } from './types.ts';

type Listener = (event: TaskEvent) => void;

export class TaskScheduler {
  private readonly listeners = new Set<{ notify: Listener }>();
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  /** Observe lifecycle events synchronously. Observer exceptions are isolated from the run. */
  subscribe(notify: Listener): () => void {
    const subscription = { notify };
    this.listeners.add(subscription);
    return () => { this.listeners.delete(subscription); };
  }

  async run({ signal }: RunOptions = {}): Promise<RunSummary> {
    const graph = buildGraph(this.tasks, this.options);
    const signals = [this.options.signal, signal].filter((entry) => entry !== undefined);
    return executeGraph(graph, signals, (event) => {
      Object.freeze(event);
      for (const subscription of [...this.listeners]) {
        if (this.listeners.has(subscription)) {
          try {
            subscription.notify(event);
          } catch {
            // Observers cannot alter task outcomes or interrupt other observers.
          }
        }
      }
    });
  }
}
