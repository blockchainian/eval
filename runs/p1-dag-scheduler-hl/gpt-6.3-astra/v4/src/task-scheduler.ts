import { buildTaskGraph, ReadyQueue, type TaskGraph } from './task-graph.ts';
import type { RunOptions, RunResult, SchedulerOptions, Task, TaskEvent, TaskResult } from './types.ts';

type TaskListener = (event: TaskEvent) => void;

export class TaskScheduler {
  private readonly tasks: readonly Task[];
  private readonly options: SchedulerOptions;
  private readonly listeners = new Set<TaskListener>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.tasks = tasks;
    this.options = options;
  }

  validate(): void {
    buildTaskGraph(this.tasks, this.options);
  }

  topologicalOrder(): string[] {
    return buildTaskGraph(this.tasks, this.options).order;
  }

  async run(options: RunOptions = {}): Promise<RunResult> {
    const graph = buildTaskGraph(this.tasks, this.options);
    const run = new TaskRun(graph, this.options, options, this.notifyListeners);
    return run.executeGraph();
  }

  subscribe(listener: TaskListener): () => void {
    const subscription: TaskListener = event => listener(event);
    this.listeners.add(subscription);
    return () => {
      this.listeners.delete(subscription);
    };
  }

  private readonly notifyListeners = (event: TaskEvent): void => {
    Object.freeze(event);
    for (const listener of [...this.listeners]) {
      try {
        const response: unknown = listener(event);
        if (response instanceof Promise) {
          response.catch(() => {});
        }
      } catch {
        // Observers cannot change the outcome of a task.
      }
    }
  };
}

class TaskRun {
  private readonly graph: TaskGraph;
  private readonly concurrency: number;
  private readonly isFailFast: boolean;
  private readonly notifyListeners: TaskListener;
  private readonly controller = new AbortController();
  private readonly signal: AbortSignal;
  private readonly readyQueue = new ReadyQueue();
  private readonly remainingDependencies = new Map<string, number>();
  private readonly results = new Map<string, TaskResult>();
  private readonly completionOrder: string[] = [];
  private activeCount = 0;
  private success = true;

  constructor(graph: TaskGraph, config: SchedulerOptions, options: RunOptions, notifyListeners: TaskListener) {
    this.graph = graph;
    this.concurrency = config.concurrency ?? Infinity;
    this.isFailFast = config.failureMode !== 'continue-on-error';
    this.notifyListeners = notifyListeners;

    const signals = [this.controller.signal];
    if (config.signal) {
      signals.push(config.signal);
    }
    if (options.signal) {
      signals.push(options.signal);
    }
    this.signal = AbortSignal.any(signals);
  }

  async executeGraph(): Promise<RunResult> {
    for (const task of this.graph.tasksById.values()) {
      const count = task.dependencies.length;
      this.remainingDependencies.set(task.id, count);
      if (count === 0) {
        this.readyQueue.pushTask(task.id);
      }
    }

    const cancelPending = () => {
      for (const taskId of this.remainingDependencies.keys()) {
        this.remainingDependencies.delete(taskId);
        this.recordResult({ taskId, status: 'cancelled', attempts: 0 });
      }
    };
    if (this.signal.aborted) {
      cancelPending();
    } else {
      this.signal.addEventListener('abort', cancelPending, { once: true });
    }

    await new Promise<void>((resolve, reject) => {
      const dispatchReadyTasks = () => {
        while (!this.signal.aborted && this.activeCount < this.concurrency) {
          const taskId = this.readyQueue.popTask();
          if (taskId === undefined) {
            break;
          }
          this.remainingDependencies.delete(taskId);
          this.activeCount++;
          this.executeTask(this.graph.tasksById.get(taskId)!).then(() => {
            this.activeCount--;
            dispatchReadyTasks();
          }, reject);
        }
        if (this.activeCount === 0) {
          resolve();
        }
      };
      dispatchReadyTasks();
    });

    this.signal.removeEventListener('abort', cancelPending);
    return { success: this.success, results: this.results, completionOrder: this.completionOrder };
  }

  private async executeTask(task: Task): Promise<void> {
    const { id: taskId, run, retry } = task;
    const { maxRetries = 0, delayMs = 0 } = retry ?? {};
    const outputs = this.getDependencyOutputs(task.dependencies ?? []);

    let attempts = 0;
    while (!this.signal.aborted) {
      attempts++;
      this.notifyListeners({ type: 'start', taskId, attempt: attempts });
      let output: unknown;
      try {
        output = await run({ taskId, attempt: attempts, signal: this.signal, outputs });
      } catch (error) {
        if (this.signal.aborted) {
          break;
        }
        if (attempts > maxRetries) {
          this.recordResult({ taskId, attempts, status: 'failed', error });
          if (this.isFailFast) {
            this.controller.abort(error);
          } else {
            this.skipDependents(taskId);
          }
          return;
        }

        this.notifyListeners({ type: 'retry', taskId, attempt: attempts, error });
        await waitForRetry(delayMs, this.signal);
        continue;
      }

      this.recordResult({ taskId, attempts, status: 'succeeded', output });
      this.releaseDependents(taskId);
      return;
    }
    this.recordResult({ taskId, attempts, status: 'cancelled' });
  }

  private getDependencyOutputs(dependencies: readonly string[]): ReadonlyMap<string, unknown> {
    const outputs = new Map<string, unknown>();
    for (const id of dependencies) {
      const result = this.results.get(id)!;
      if (result.status === 'succeeded') {
        outputs.set(id, result.output);
      }
    }

    // Keep the mutable map private, including the third argument of forEach.
    const view: ReadonlyMap<string, unknown> = {
      size: outputs.size,
      get: outputs.get.bind(outputs),
      has: outputs.has.bind(outputs),
      entries: outputs.entries.bind(outputs),
      keys: outputs.keys.bind(outputs),
      values: outputs.values.bind(outputs),
      [Symbol.iterator]: outputs[Symbol.iterator].bind(outputs),
      forEach(callback, thisArg) {
        for (const [id, output] of outputs) {
          callback.call(thisArg, output, id, view);
        }
      },
    };
    return Object.freeze(view);
  }

  private releaseDependents(taskId: string): void {
    for (const id of this.graph.dependentsById.get(taskId)!) {
      const count = this.remainingDependencies.get(id);
      if (count === undefined) {
        continue;
      }
      this.remainingDependencies.set(id, count - 1);
      if (count === 1) {
        this.readyQueue.pushTask(id);
      }
    }
  }

  private skipDependents(taskId: string): void {
    const queue = [taskId];
    for (const id of queue) {
      for (const dependentId of this.graph.dependentsById.get(id) ?? []) {
        if (this.remainingDependencies.delete(dependentId)) {
          queue.push(dependentId);
          this.recordResult({ taskId: dependentId, status: 'skipped', attempts: 0 });
        }
      }
    }
  }

  private recordResult(result: TaskResult): void {
    const { taskId, status, attempts } = result;
    this.results.set(taskId, result);
    if (status !== 'succeeded') {
      this.success = false;
    }
    if (status === 'succeeded' || status === 'failed') {
      this.completionOrder.push(taskId);
    }
    this.notifyListeners({ type: 'complete', taskId, status, attempts });
  }
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  // Node clamps timeouts above the signed 32-bit limit to one millisecond.
  while (delayMs > 0 && !signal.aborted) {
    const duration = Math.min(Math.ceil(delayMs), 2 ** 31 - 1);
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finishWait, duration);
      signal.addEventListener('abort', finishWait, { once: true });

      function finishWait() {
        clearTimeout(timer);
        signal.removeEventListener('abort', finishWait);
        resolve();
      }
    });
    delayMs -= duration;
  }
}
