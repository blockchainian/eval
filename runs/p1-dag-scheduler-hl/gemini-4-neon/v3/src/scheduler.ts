import { InvalidConfigError } from './errors.ts';
import { executeTaskGraph } from './execution.ts';
import { buildValidatedTaskGraph } from './graph.ts';
import type {
  ExecutionSummary,
  LifecycleEvent,
  LifecycleListener,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  Unsubscribe,
  ValidatedTaskGraph,
} from './types.ts';

interface SubscriptionEntry {
  readonly listener: LifecycleListener;
}

function snapshotTasks(tasks: readonly TaskDefinition[]): readonly TaskDefinition[] {
  if (!Array.isArray(tasks)) {
    return tasks;
  }

  return tasks.map((task) => {
    if (typeof task !== 'object' || task === null) {
      return task;
    }

    return {
      id: task.id,
      dependencies: Array.isArray(task.dependencies)
        ? [...task.dependencies]
        : task.dependencies,
      retry:
        typeof task.retry === 'object' && task.retry !== null
          ? { maxRetries: task.retry.maxRetries, delayMs: task.retry.delayMs }
          : task.retry,
      run: task.run,
    };
  });
}

function snapshotOptions(options?: SchedulerOptions): SchedulerOptions | undefined {
  if (options === undefined) {
    return undefined;
  }

  return {
    concurrency: options.concurrency,
    failureMode: options.failureMode,
    signal: options.signal,
  };
}

export class DagScheduler {
  private readonly rawTasks: readonly TaskDefinition[];
  private readonly rawOptions: SchedulerOptions | undefined;
  private readonly subscriptions = new Set<SubscriptionEntry>();
  private cachedGraph: ValidatedTaskGraph | undefined;

  constructor(tasks: readonly TaskDefinition[], options?: SchedulerOptions) {
    this.rawTasks = snapshotTasks(tasks);
    this.rawOptions = snapshotOptions(options);
  }

  validate(): void {
    this.ensureValidatedGraph();
  }

  getTopologicalOrder(): string[] {
    const graph = this.ensureValidatedGraph();
    return [...graph.topologicalOrder];
  }

  subscribe(listener: LifecycleListener): Unsubscribe {
    if (typeof listener !== 'function') {
      throw new InvalidConfigError(
        'listener',
        'Lifecycle listener must be a function.',
      );
    }

    const entry: SubscriptionEntry = { listener };
    this.subscriptions.add(entry);

    let active = true;
    return () => {
      if (!active) {
        return;
      }
      active = false;
      this.subscriptions.delete(entry);
    };
  }

  async run(options?: RunOptions): Promise<ExecutionSummary> {
    const graph = this.ensureValidatedGraph();

    return executeTaskGraph({
      graph,
      emit: (event) => {
        this.emitEvent(event);
      },
      schedulerSignal: this.rawOptions?.signal,
      runSignal: options?.signal,
    });
  }

  private ensureValidatedGraph(): ValidatedTaskGraph {
    if (this.cachedGraph === undefined) {
      this.cachedGraph = buildValidatedTaskGraph(this.rawTasks, this.rawOptions);
    }
    return this.cachedGraph;
  }

  private emitEvent(event: LifecycleEvent): void {
    if (this.subscriptions.size === 0) {
      return;
    }

    const snapshot = [...this.subscriptions];
    for (const entry of snapshot) {
      if (!this.subscriptions.has(entry)) {
        continue;
      }

      try {
        entry.listener(event);
      } catch {
        // Isolate listener failures so scheduler state remains consistent
      }
    }
  }
}
