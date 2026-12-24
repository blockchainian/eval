import { ConfigurationError } from './errors.ts';
import { Execution } from './execution.ts';
import { buildTaskGraph, type TaskGraph } from './graph.ts';
import type {
  RunOptions,
  RunSummary,
  SchedulerEvent,
  SchedulerListener,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

export class DagScheduler {
  private readonly tasks: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;
  private readonly subscriptions = new Set<{ listener: SchedulerListener }>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): void {
    this.buildValidatedGraph();
  }

  getTopologicalOrder(): string[] {
    return this.buildValidatedGraph().topologicalOrder;
  }

  async run(runOptions: RunOptions = {}): Promise<RunSummary> {
    const graph = this.buildValidatedGraph();
    const signals = [this.options.signal, runOptions.signal].filter((signal) => signal !== undefined);
    const execution = new Execution(graph, {
      concurrency: this.options.concurrency ?? Infinity,
      failureMode: this.options.failureMode ?? 'fail-fast',
      signals,
      emit: (event) => this.emit(event),
    });
    return execution.execute();
  }

  subscribe(listener: SchedulerListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  private buildValidatedGraph(): TaskGraph {
    const { concurrency = Infinity, failureMode = 'fail-fast' } = this.options;
    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new ConfigurationError('concurrency', `${concurrency} must be Infinity or an integer >= 1`);
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new ConfigurationError('failureMode', `unknown mode "${failureMode}"`);
    }
    return buildTaskGraph(this.tasks);
  }

  private emit(event: SchedulerEvent): void {
    for (const { listener } of [...this.subscriptions]) {
      try {
        listener(event);
      } catch {
        // A failing listener must not corrupt the run or starve other listeners.
      }
    }
  }
}
