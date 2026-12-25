import { prepareGraph } from './graph.ts';
import { execute } from './execution.ts';
import type { RunOptions, RunSummary, SchedulerOptions, Task, TaskEvents } from './types.ts';

type Subscribers = {
  [Name in keyof TaskEvents]: Set<(event: TaskEvents[Name]) => unknown>;
};

export class Scheduler {
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;
  private readonly subscribers: Subscribers = {
    'task:start': new Set(),
    'task:retry': new Set(),
    'task:complete': new Set(),
  };

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): void {
    prepareGraph(this.tasks, this.options);
  }

  topologicalOrder(): string[] {
    return prepareGraph(this.tasks, this.options).order;
  }

  on<Name extends keyof TaskEvents>(name: Name, listener: (event: TaskEvents[Name]) => void) {
    const subscription = (event: TaskEvents[Name]) => listener(event);
    this.subscribers[name].add(subscription);
    return () => {
      this.subscribers[name].delete(subscription);
    };
  }

  private emit = <Name extends keyof TaskEvents>(name: Name, event: TaskEvents[Name]): void => {
    Object.freeze(event);
    const listeners: Set<(event: TaskEvents[Name]) => unknown> = this.subscribers[name];
    for (const listener of [...listeners]) {
      try {
        const response = listener(event);
        if (response !== undefined) {
          void Promise.resolve(response).catch(() => {});
        }
      } catch {
        // Observers cannot change the outcome of a task.
      }
    }
  };

  async run({ signal }: RunOptions = {}): Promise<RunSummary> {
    const options = { ...this.options };
    const graph = prepareGraph(this.tasks, options);
    return execute(graph, options, signal, this.emit);
  }
}
