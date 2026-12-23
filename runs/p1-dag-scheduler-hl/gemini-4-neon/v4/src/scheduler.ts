import { executeTaskGraph } from './execution.ts';
import {
  buildValidatedTaskGraph,
  normalizeSchedulerOptions,
  type NormalizedSchedulerOptions,
  type ValidatedTaskGraph,
} from './graph.ts';
import type {
  ExecutionResult,
  LifecycleListener,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  TaskLifecycleEvent,
  Unsubscribe,
} from './types.ts';

interface SubscriptionEntry {
  readonly listener: LifecycleListener;
}

export class DagScheduler {
  private readonly graph: ValidatedTaskGraph;
  private readonly options: NormalizedSchedulerOptions;
  private readonly subscriptions = new Set<SubscriptionEntry>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.options = normalizeSchedulerOptions(options);
    this.graph = buildValidatedTaskGraph(tasks);
  }

  getTopologicalOrder(): readonly string[] {
    return [...this.graph.topologicalOrder];
  }

  subscribe(listener: LifecycleListener): Unsubscribe {
    const entry: SubscriptionEntry = { listener };
    this.subscriptions.add(entry);

    return () => {
      this.subscriptions.delete(entry);
    };
  }

  run(options: RunOptions = {}): Promise<ExecutionResult> {
    return executeTaskGraph(
      this.graph,
      this.options,
      options.signal,
      (event) => {
        this.emitLifecycleEvent(event);
      }
    );
  }

  private emitLifecycleEvent(event: TaskLifecycleEvent): void {
    const snapshot = [...this.subscriptions];

    for (const entry of snapshot) {
      if (!this.subscriptions.has(entry)) {
        continue;
      }

      try {
        entry.listener(event);
      } catch {
        // Isolate listener failures so scheduler state and other listeners remain intact
      }
    }
  }
}

export async function runTaskGraph(
  tasks: readonly TaskDefinition[],
  options: SchedulerOptions = {}
): Promise<ExecutionResult> {
  const scheduler = new DagScheduler(tasks, options);
  return scheduler.run();
}
