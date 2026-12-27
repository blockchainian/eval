import { dependencyOutputs, executeTask } from './attempts.ts';
import { buildGraph, ReadyQueue, topologicalOrder } from './graph.ts';
import type {
  RunOptions, RunSummary, SchedulerEvent, SchedulerOptions, Task, TaskResult,
} from './types.ts';

type Listener = (event: SchedulerEvent) => void;

export class Scheduler {
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;
  private readonly listeners = new Set<Listener>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): void {
    buildGraph(this.tasks, this.options);
  }

  topologicalOrder(): string[] {
    return topologicalOrder(buildGraph(this.tasks, this.options));
  }

  subscribe(listener: Listener): () => void {
    const subscription: Listener = event => listener(event);
    this.listeners.add(subscription);
    return () => {
      this.listeners.delete(subscription);
    };
  }

  private emit = (event: SchedulerEvent): void => {
    Object.freeze(event);
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // Observer failures must not change task outcomes or block other observers.
      }
    }
  };

  async run(options: RunOptions = {}): Promise<RunSummary> {
    const graph = buildGraph(this.tasks, this.options);
    const { concurrency = Infinity, failureMode = 'fail-fast' } = this.options;
    const controller = new AbortController();
    const signals = [controller.signal];
    if (this.options.signal) {
      signals.push(this.options.signal);
    }
    if (options.signal) {
      signals.push(options.signal);
    }
    const signal = AbortSignal.any(signals);
    const ready = new ReadyQueue(graph);
    const pending = new Set(graph.keys());
    const results = new Map<string, TaskResult>();
    const completionOrder: string[] = [];
    const emit = this.emit;
    let success = true;
    let active = 0;
    let dispatching = false;

    function record(result: TaskResult) {
      const { taskId, status, attempts } = result;
      results.set(taskId, result);
      if (status !== 'succeeded') {
        success = false;
      }
      if (status === 'succeeded' || status === 'failed') {
        completionOrder.push(taskId);
      }
      emit({ type: 'complete', taskId, status, attempts });
    }

    function cancelPending() {
      for (const taskId of pending) {
        pending.delete(taskId);
        record({ taskId, status: 'cancelled', attempts: 0 });
      }
    }

    function skipDependents(failedId: string) {
      const queue = [failedId];
      for (const id of queue) {
        for (const taskId of graph.get(id)!.dependents) {
          if (pending.delete(taskId)) {
            queue.push(taskId);
            record({ taskId, status: 'skipped', attempts: 0 });
          }
        }
      }
    }

    return new Promise<RunSummary>((resolve) => {
      function complete(result: TaskResult) {
        active--;
        record(result);

        if (!signal.aborted) {
          if (result.status === 'succeeded') {
            ready.release(result.taskId);
          } else if (failureMode === 'fail-fast') {
            controller.abort();
          } else {
            skipDependents(result.taskId);
          }
        }
        dispatch();
      }

      function dispatch() {
        // A synchronous throw can complete a task inside this loop.
        if (dispatching) {
          return;
        }
        dispatching = true;
        while (!signal.aborted && active < concurrency) {
          const taskId = ready.pop();
          if (taskId === undefined) {
            break;
          }
          pending.delete(taskId);
          active++;
          const { task, dependencies } = graph.get(taskId)!;
          const outputs = dependencyOutputs(dependencies, results);
          void executeTask(task, outputs, signal, emit, complete);
        }
        dispatching = false;

        if (results.size === graph.size) {
          signal.removeEventListener('abort', cancelPending);
          resolve({ success, results, completionOrder });
        }
      }

      if (signal.aborted) {
        cancelPending();
      } else {
        signal.addEventListener('abort', cancelPending, { once: true });
      }
      dispatch();
    });
  }
}
