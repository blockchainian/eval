import { buildTaskGraph } from './graph.ts';
import { runTaskGraph } from './execution.ts';
import type { RunOptions, RunResult, SchedulerOptions, Task, TaskEvent, TaskListener } from './types.ts';

export class TaskScheduler {
  private readonly tasks: readonly Task[];
  private readonly schedulerOptions: SchedulerOptions;
  private readonly subscriptions = new Set<{ listener: TaskListener }>();

  constructor(tasks: readonly Task[], schedulerOptions: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.schedulerOptions = schedulerOptions;
  }

  validate(): void {
    buildTaskGraph(this.tasks, this.schedulerOptions);
  }

  topologicalOrder(): string[] {
    return buildTaskGraph(this.tasks, this.schedulerOptions).topologicalOrder;
  }

  subscribe(taskListener: TaskListener): () => void {
    const subscription = { listener: taskListener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  private emitTaskEvent = (taskEvent: TaskEvent): void => {
    Object.freeze(taskEvent);
    for (const { listener } of [...this.subscriptions]) {
      try {
        listener(taskEvent);
      } catch {
        // Observer failures must not change task outcomes or block other observers.
      }
    }
  };

  async run(runOptions: RunOptions = {}): Promise<RunResult> {
    const taskGraph = buildTaskGraph(this.tasks, this.schedulerOptions);
    return runTaskGraph(taskGraph, this.schedulerOptions, runOptions.signal, this.emitTaskEvent);
  }
}
