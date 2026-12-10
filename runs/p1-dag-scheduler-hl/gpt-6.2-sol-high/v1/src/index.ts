import { buildGraph, ReadyQueue } from './graph.ts';
import { executeGraph } from './run.ts';
import type { LifecycleListener, RunOptions, RunResult, SchedulerOptions, TaskDefinition } from './types.ts';

export { GraphValidationError } from './graph.ts';
export type * from './types.ts';

export class DagScheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #options: SchedulerOptions;
  readonly #subscriptions = new Set<{ listener: LifecycleListener }>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.#tasks = tasks;
    this.#options = options;
  }

  validate(): void {
    buildGraph(this.#tasks, this.#options);
  }

  getTopologicalOrder(): string[] {
    const { tasks } = buildGraph(this.#tasks, this.#options);
    const ready = new ReadyQueue(tasks.values());
    const order: string[] = [];

    for (let task = ready.take(); task; task = ready.take()) {
      order.push(task.id);
      ready.satisfyDependents(task);
    }

    return order;
  }

  subscribe(listener: LifecycleListener): () => void {
    const subscription = { listener };
    this.#subscriptions.add(subscription);

    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  async run(options: RunOptions = {}): Promise<RunResult> {
    const graph = buildGraph(this.#tasks, this.#options);
    const signals = [this.#options.signal, options.signal].filter(signal => signal !== undefined);

    return executeGraph(graph, signals, event => {
      Object.freeze(event);
      for (const { listener } of [...this.#subscriptions]) {
        try {
          listener(event);
        } catch {
          // Observers cannot interrupt task execution or settlement.
        }
      }
    });
  }
}
