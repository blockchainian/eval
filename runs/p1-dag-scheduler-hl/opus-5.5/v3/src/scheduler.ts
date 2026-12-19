import { execute } from './execution.ts';
import { buildPlan } from './plan.ts';
import type {
  RunOptions,
  RunResult,
  SchedulerEvent,
  SchedulerListener,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

/** Runs a fixed graph of tasks; every call to `run` is an independent execution. */
export class DagScheduler {
  private readonly tasks: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;
  private readonly listeners = new Set<{ readonly listener: SchedulerListener }>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.tasks = tasks.map((task) => ({
      ...task,
      dependsOn: task.dependsOn === undefined ? undefined : [...task.dependsOn],
      retry: task.retry === undefined ? undefined : { ...task.retry },
    }));
    this.options = { ...options };
  }

  /**
   * Validates the graph and returns its deterministic topological order.
   * Throws a GraphValidationError subclass if the graph is invalid.
   */
  validate(): string[] {
    return [...buildPlan(this.tasks, this.options).order];
  }

  /**
   * Executes the graph. Rejects with a GraphValidationError, before invoking
   * any task, if the graph is invalid; otherwise resolves once every task settles.
   */
  async run(options: RunOptions = {}): Promise<RunResult> {
    const plan = buildPlan(this.tasks, this.options);
    const signals = [this.options.signal, options.signal].filter((signal) => signal !== undefined);
    return execute(plan, signals, (event) => this.emit(event));
  }

  /** Delivers lifecycle events synchronously to `listener` until the returned function is called. */
  subscribe(listener: SchedulerListener): () => void {
    const subscription = { listener };
    this.listeners.add(subscription);
    return () => {
      this.listeners.delete(subscription);
    };
  }

  private emit(event: SchedulerEvent): void {
    for (const { listener } of [...this.listeners]) {
      listener(event);
    }
  }
}
