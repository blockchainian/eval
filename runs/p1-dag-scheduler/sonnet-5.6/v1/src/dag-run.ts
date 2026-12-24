import { IdQueue } from './id-queue.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

export interface DagRunOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly externalSignals: readonly AbortSignal[];
  readonly emit: (event: RunEvent) => void;
}

interface TaskNode {
  readonly task: TaskDefinition;
  readonly dependentIds: string[];
  unmetCount: number;
  started: boolean;
}

const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * State of a single run over an already validated graph.
 * State is always updated before events are emitted, because listeners may abort the run.
 */
export class DagRun {
  private readonly options: DagRunOptions;
  private readonly nodes = new Map<string, TaskNode>();
  private readonly results = new Map<string, TaskResult>();
  private readonly order: string[] = [];
  private readonly readyIds = new IdQueue();
  private readonly controller = new AbortController();
  private readonly completion: Promise<RunSummary>;
  private resolveCompletion!: (summary: RunSummary) => void;
  private rejectCompletion!: (error: unknown) => void;
  private activeCount = 0;
  private succeededCount = 0;

  constructor(tasks: readonly TaskDefinition[], options: DagRunOptions) {
    this.options = options;
    this.completion = new Promise((resolve, reject) => {
      this.resolveCompletion = resolve;
      this.rejectCompletion = reject;
    });

    for (const task of tasks) {
      this.nodes.set(task.id, { task, dependentIds: [], unmetCount: task.deps?.length ?? 0, started: false });
    }
    for (const task of tasks) {
      for (const dependencyId of task.deps ?? []) {
        this.nodes.get(dependencyId)!.dependentIds.push(task.id);
      }
      if (!task.deps?.length) {
        this.readyIds.push(task.id);
      }
    }
  }

  async execute(): Promise<RunSummary> {
    const { externalSignals } = this.options;
    const abortRun = (event: Event) => this.abort((event.target as AbortSignal).reason);

    const abortedSignal = externalSignals.find((signal) => signal.aborted);
    if (abortedSignal) {
      this.abort(abortedSignal.reason);
    } else {
      for (const signal of externalSignals) {
        signal.addEventListener('abort', abortRun);
      }
      this.dispatch();
    }
    this.finishIfSettled();

    try {
      return await this.completion;
    } finally {
      for (const signal of externalSignals) {
        signal.removeEventListener('abort', abortRun);
      }
    }
  }

  private dispatch(): void {
    while (!this.controller.signal.aborted && this.activeCount < this.options.concurrency && this.readyIds.size > 0) {
      const node = this.nodes.get(this.readyIds.pop()!)!;
      node.started = true;
      this.activeCount += 1;
      this.executeTask(node).catch(this.rejectCompletion);
    }
  }

  private async executeTask(node: TaskNode): Promise<void> {
    const { task } = node;
    const { signal } = this.controller;
    const maxRetries = task.retry?.maxRetries ?? 0;
    let attempts = 0;

    while (!signal.aborted) {
      const attempt = attempts + 1;
      this.options.emit({ type: 'task:start', taskId: task.id, attempt });
      if (signal.aborted) {
        break;
      }

      attempts = attempt;
      try {
        const dependencyResults = new Map(
          (task.deps ?? []).map((dependencyId) => [dependencyId, this.results.get(dependencyId)!.value]),
        );
        const value = await task.run({ taskId: task.id, attempt, signal, results: dependencyResults });
        this.finishTask(node, { id: task.id, status: 'succeeded', attempts, value });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.finishTask(node, { id: task.id, status: 'cancelled', attempts, error });
          return;
        }
        if (attempt > maxRetries) {
          this.finishTask(node, { id: task.id, status: 'failed', attempts, error });
          return;
        }
        this.options.emit({ type: 'task:retry', taskId: task.id, attempt, error });
        await waitUnlessAborted(task.retry?.delayMs ?? 0, signal);
      }
    }

    this.finishTask(node, { id: task.id, status: 'cancelled', attempts });
  }

  private finishTask(node: TaskNode, result: TaskResult): void {
    this.activeCount -= 1;
    this.recordResult(result);

    // Update dependents before any listener runs
    let skippedResults: TaskResult[] = [];
    if (result.status === 'succeeded') {
      this.releaseDependents(node);
    } else if (result.status === 'failed' && this.options.failureMode === 'continue-on-error') {
      skippedResults = this.skipDependents(node);
    }

    this.emitCompletions([result, ...skippedResults]);
    if (result.status === 'failed' && this.options.failureMode === 'fail-fast') {
      this.abort(result.error);
    }

    this.dispatch();
    this.finishIfSettled();
  }

  private releaseDependents(node: TaskNode): void {
    for (const dependentId of node.dependentIds) {
      const dependent = this.nodes.get(dependentId)!;
      dependent.unmetCount -= 1;
      if (dependent.unmetCount === 0) {
        this.readyIds.push(dependentId);
      }
    }
  }

  private skipDependents(failedNode: TaskNode): TaskResult[] {
    const skippedResults: TaskResult[] = [];
    const pendingIds = [...failedNode.dependentIds];
    // The list grows while it is walked, covering transitive dependents
    for (const taskId of pendingIds) {
      if (this.results.has(taskId)) {
        continue;
      }
      const skippedResult: TaskResult = { id: taskId, status: 'skipped', attempts: 0 };
      this.recordResult(skippedResult);
      skippedResults.push(skippedResult);
      for (const dependentId of this.nodes.get(taskId)!.dependentIds) {
        pendingIds.push(dependentId);
      }
    }
    return skippedResults;
  }

  /** Aborts in-flight tasks and cancels every task that has not started. */
  private abort(reason: unknown): void {
    if (this.controller.signal.aborted) {
      return;
    }
    this.controller.abort(reason);

    const cancelledResults: TaskResult[] = [];
    for (const [taskId, node] of this.nodes) {
      if (!node.started && !this.results.has(taskId)) {
        const cancelledResult: TaskResult = { id: taskId, status: 'cancelled', attempts: 0 };
        this.recordResult(cancelledResult);
        cancelledResults.push(cancelledResult);
      }
    }
    this.emitCompletions(cancelledResults);
    this.finishIfSettled();
  }

  private recordResult(result: TaskResult): void {
    this.results.set(result.id, result);
    if (result.status === 'succeeded') {
      this.succeededCount += 1;
    }
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.order.push(result.id);
    }
  }

  private emitCompletions(results: readonly TaskResult[]): void {
    for (const { id, status, attempts } of results) {
      this.options.emit({ type: 'task:complete', taskId: id, status, attempts });
    }
  }

  private finishIfSettled(): void {
    if (this.results.size === this.nodes.size) {
      this.resolveCompletion({
        succeeded: this.succeededCount === this.nodes.size,
        results: this.results,
        order: this.order,
      });
    }
  }
}

function waitUnlessAborted(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let remainingMs = delayMs;
    let timer: ReturnType<typeof setTimeout>;
    const stopWaiting = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stopWaiting);
      resolve();
    };
    // Long delays are split because timers overflow past MAX_TIMER_MS
    const scheduleChunk = () => {
      const chunkMs = Math.min(remainingMs, MAX_TIMER_MS);
      remainingMs -= chunkMs;
      timer = setTimeout(remainingMs > 0 ? scheduleChunk : stopWaiting, chunkMs);
    };

    signal.addEventListener('abort', stopWaiting);
    scheduleChunk();
  });
}
