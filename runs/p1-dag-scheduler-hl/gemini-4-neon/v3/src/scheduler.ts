import { LifecycleBus } from './events.ts';
import { executeGraph } from './executor.ts';
import { validateGraph, validateSchedulerOptions } from './graph.ts';
import type {
  ExecutionSummary,
  LifecycleListener,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  Unsubscribe
} from './types.ts';

function cloneTaskDefinition(task: TaskDefinition): TaskDefinition {
  const cloned: {
    id: string;
    run: TaskDefinition['run'];
    dependencies?: readonly string[];
    retry?: TaskDefinition['retry'];
  } = {
    id: task.id,
    run: task.run
  };

  if (task.dependencies !== undefined) {
    cloned.dependencies = [...task.dependencies];
  }

  if (task.retry !== undefined) {
    cloned.retry =
      typeof task.retry === 'object' && task.retry !== null
        ? { ...task.retry }
        : task.retry;
  }

  return cloned;
}

export class DagScheduler {
  private readonly tasks: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;
  private readonly bus: LifecycleBus;

  constructor(
    tasks: readonly TaskDefinition[],
    options: SchedulerOptions = {}
  ) {
    this.tasks = tasks.map(cloneTaskDefinition);
    this.options = { ...options };
    this.bus = new LifecycleBus();
  }

  subscribe(listener: LifecycleListener): Unsubscribe {
    return this.bus.subscribe(listener);
  }

  validate(): void {
    validateSchedulerOptions(this.options);
    validateGraph(this.tasks);
  }

  getTopologicalOrder(): readonly string[] {
    const graph = validateGraph(this.tasks);

    return graph.topologicalOrder;
  }

  async run(runOptions?: RunOptions): Promise<ExecutionSummary> {
    const normalizedOptions = validateSchedulerOptions(this.options);
    const graph = validateGraph(this.tasks);

    return await executeGraph(graph, normalizedOptions, this.bus, runOptions);
  }
}
