import { buildGraph } from './graph.ts';
import { execute } from './execution.ts';
import type { Listener, RunOptions, RunResult, SchedulerOptions, Task } from './types.ts';

export class Scheduler {
  readonly #tasks: readonly Task[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Set<Listener>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.#tasks = tasks;
    this.#options = options;
  }

  subscribe(listener: Listener): () => void {
    const subscription: Listener = event => listener(event);
    this.#listeners.add(subscription);

    return () => {
      this.#listeners.delete(subscription);
    };
  }

  async run({ signal }: RunOptions = {}): Promise<RunResult> {
    const graph = buildGraph(this.#tasks, this.#options);

    return execute(graph, this.#options, signal, event => {
      for (const listener of [...this.#listeners]) {
        listener(event);
      }
    });
  }
}
