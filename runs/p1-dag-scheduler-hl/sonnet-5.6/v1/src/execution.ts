import type { TaskGraph, TaskNode } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import { startRetryDelay } from './retry-delay.ts';
import type { FailureMode, RunSummary, SchedulerEvent, TaskResult } from './types.ts';

interface ExecutionSettings {
  concurrency: number;
  failureMode: FailureMode;
  signals: AbortSignal[];
  emit: (event: SchedulerEvent) => void;
}

// State of a single run of a validated graph.
export class Execution {
  private readonly graph: TaskGraph;
  private readonly settings: ExecutionSettings;
  private readonly abortController = new AbortController();
  private readonly results = new Map<string, TaskResult>();
  private readonly completionOrder: string[] = [];
  private readonly startedIds = new Set<string>();
  private readonly remainingCounts = new Map<string, number>();
  private readonly readyQueue = new ReadyQueue();
  private readonly delayInterrupts = new Set<() => void>();
  private activeCount = 0;
  private isDispatching = false;
  private finish: () => void = () => {};

  constructor(graph: TaskGraph, settings: ExecutionSettings) {
    this.graph = graph;
    this.settings = settings;
  }

  async execute(): Promise<RunSummary> {
    const finished = new Promise<void>((resolve) => {
      this.finish = resolve;
    });
    const unlinkSignals = this.linkExternalSignals();

    for (const node of this.graph.nodes.values()) {
      this.remainingCounts.set(node.id, node.dependencies.length);
      if (node.dependencies.length === 0) {
        this.readyQueue.push(node.id);
      }
    }
    if (this.graph.nodes.size === 0) {
      this.finish();
    }
    this.dispatchReadyTasks();

    await finished;
    unlinkSignals();
    return this.summarize();
  }

  private linkExternalSignals(): () => void {
    const unlinkers: Array<() => void> = [];
    for (const signal of this.settings.signals) {
      if (signal.aborted) {
        this.cancel(signal.reason);
        continue;
      }
      const forwardAbort = () => this.cancel(signal.reason);
      signal.addEventListener('abort', forwardAbort, { once: true });
      unlinkers.push(() => signal.removeEventListener('abort', forwardAbort));
    }
    return () => unlinkers.forEach((unlink) => unlink());
  }

  private cancel(reason?: unknown): void {
    if (this.abortController.signal.aborted) {
      return;
    }
    this.abortController.abort(reason);

    // Unstarted tasks settle first, then pending retry delays are interrupted.
    for (const id of this.graph.topologicalOrder) {
      if (!this.startedIds.has(id) && !this.results.has(id)) {
        this.settle({ taskId: id, status: 'cancelled', attempts: 0 });
      }
    }
    for (const interrupt of [...this.delayInterrupts]) {
      interrupt();
    }
  }

  private dispatchReadyTasks(): void {
    // A listener or task may re-enter while the loop below is running.
    if (this.isDispatching) {
      return;
    }
    this.isDispatching = true;
    while (
      !this.abortController.signal.aborted &&
      this.activeCount < this.settings.concurrency &&
      this.readyQueue.size > 0
    ) {
      const node = this.graph.nodes.get(this.readyQueue.pop()!)!;
      this.startedIds.add(node.id);
      this.activeCount += 1;
      void this.runTask(node);
    }
    this.isDispatching = false;
  }

  private async runTask(node: TaskNode): Promise<void> {
    const result = await this.attemptTask(node);
    this.activeCount -= 1;
    this.settle(result);

    if (result.status === 'succeeded') {
      this.releaseDependents(node);
    } else if (result.status === 'failed') {
      if (this.settings.failureMode === 'fail-fast') {
        this.cancel(result.error);
      } else {
        this.skipDependents(node);
      }
    }
    this.dispatchReadyTasks();
  }

  private async attemptTask(node: TaskNode): Promise<TaskResult> {
    const { signal } = this.abortController;
    const taskId = node.id;

    for (let attempt = 1; ; attempt += 1) {
      this.settings.emit({ type: 'start', taskId, attempt });
      if (signal.aborted) {
        return { taskId, status: 'cancelled', attempts: attempt - 1 };
      }

      try {
        const dependencyOutputs = new Map(node.dependencies.map((id) => [id, this.results.get(id)!.output]));
        const output = await node.run({ taskId, attempt, signal, dependencyOutputs });
        return { taskId, status: 'succeeded', attempts: attempt, output };
      } catch (error) {
        if (signal.aborted) {
          return { taskId, status: 'cancelled', attempts: attempt };
        }
        if (attempt > node.maxRetries) {
          return { taskId, status: 'failed', attempts: attempt, error };
        }
        this.settings.emit({ type: 'retry', taskId, attempt, error });
        await this.waitForRetry(node.delayMs);
        if (signal.aborted) {
          return { taskId, status: 'cancelled', attempts: attempt };
        }
      }
    }
  }

  // Resolves when the delay elapses or the run is cancelled, whichever comes first.
  private waitForRetry(delayMs: number): Promise<void> {
    if (this.abortController.signal.aborted) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const endWait = () => {
        stopTimer();
        this.delayInterrupts.delete(endWait);
        resolve();
      };
      const stopTimer = startRetryDelay(delayMs, endWait);
      this.delayInterrupts.add(endWait);
    });
  }

  private releaseDependents(node: TaskNode): void {
    for (const dependentId of node.dependents) {
      const remaining = this.remainingCounts.get(dependentId)! - 1;
      this.remainingCounts.set(dependentId, remaining);
      if (remaining === 0 && !this.results.has(dependentId)) {
        this.readyQueue.push(dependentId);
      }
    }
  }

  private skipDependents(failedNode: TaskNode): void {
    const pendingIds = [...failedNode.dependents];
    // The array grows while being walked, which avoids recursion on deep graphs.
    for (const id of pendingIds) {
      if (this.results.has(id)) {
        continue;
      }
      this.settle({ taskId: id, status: 'skipped', attempts: 0 });
      for (const dependentId of this.graph.nodes.get(id)!.dependents) {
        pendingIds.push(dependentId);
      }
    }
  }

  private settle(result: TaskResult): void {
    const { taskId, status, attempts } = result;
    this.results.set(taskId, result);
    if (status === 'succeeded' || status === 'failed') {
      this.completionOrder.push(taskId);
    }
    this.settings.emit({ type: 'complete', taskId, status, attempts });
    if (this.results.size === this.graph.nodes.size) {
      this.finish();
    }
  }

  private summarize(): RunSummary {
    const success = [...this.results.values()].every((result) => result.status === 'succeeded');
    return { success, results: this.results, completionOrder: this.completionOrder };
  }
}
