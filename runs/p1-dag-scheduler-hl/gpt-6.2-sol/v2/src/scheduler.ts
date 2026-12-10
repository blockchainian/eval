import { validateGraph } from "./graph.ts";
import { Execution } from "./run.ts";
import type { ExecutionSummary, LifecycleListener, RunOptions, SchedulerOptions, TaskDefinition } from "./types.ts";

export class TaskScheduler {
  private readonly tasks: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;
  private readonly subscriptions = new Set<{ listener: LifecycleListener }>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): readonly string[] {
    return validateGraph(this.tasks, this.options).order;
  }

  async run({ signal }: RunOptions = {}): Promise<ExecutionSummary> {
    const graph = validateGraph(this.tasks, this.options);
    const execution = new Execution(graph, event => {
      for (const subscription of [...this.subscriptions]) {
        if (!this.subscriptions.has(subscription)) {
          continue;
        }

        try {
          subscription.listener(event);
        } catch {
          // A listener cannot interrupt delivery or change a task's outcome by throwing.
        }
      }
    }, [this.options.signal, signal]);

    return execution.run();
  }

  subscribe(listener: LifecycleListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }
}
