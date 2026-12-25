import { validateTaskGraph } from './graph.ts';
import { LexicographicalMinHeap } from './priority-queue.ts';
import type {
  ExecutionSummary,
  RetryPolicy,
  RunOptions,
  SchedulerEvent,
  SchedulerEventListener,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskOutcome,
  Unsubscribe,
  ValidatedTaskGraph,
  ValidatedTaskNode,
} from './types.ts';

interface SubscriptionEntry {
  readonly listener: SchedulerEventListener;
}

function cloneTaskDefinition(task: TaskDefinition): TaskDefinition {
  if (task === null || typeof task !== 'object') {
    return task;
  }

  const cloned: {
    id: string;
    dependencies?: readonly string[];
    retry?: RetryPolicy;
    run: (context: TaskContext) => unknown | Promise<unknown>;
  } = {
    id: task.id,
    run: task.run,
  };

  if (task.dependencies !== undefined) {
    cloned.dependencies = Array.isArray(task.dependencies)
      ? [...task.dependencies]
      : task.dependencies;
  }

  if (task.retry !== undefined) {
    cloned.retry =
      task.retry !== null && typeof task.retry === 'object'
        ? { ...task.retry }
        : task.retry;
  }

  return cloned;
}

function cloneSchedulerOptions(
  options: SchedulerOptions | undefined
): SchedulerOptions | undefined {
  if (options === undefined) {
    return undefined;
  }

  if (options === null || typeof options !== 'object') {
    return options;
  }

  return { ...options };
}

function defineReadonlyProperty(
  target: Record<string, unknown>,
  key: string,
  value: unknown
): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: false,
    configurable: false,
  });
}

function waitForRetryDelay(
  delayMs: number,
  signal: AbortSignal
): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs === 0) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    const onAbort = () => {
      clearTimeout(timerId);
      resolve(false);
    };

    const timerId = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(!signal.aborted);
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

class SchedulerRun {
  private readonly graph: ValidatedTaskGraph;
  private readonly emitEvent: (event: SchedulerEvent) => void;
  private readonly runController = new AbortController();
  private readonly activeTaskIds = new Set<string>();
  private readonly outcomes = new Map<string, TaskOutcome>();
  private readonly outputs = new Map<string, unknown>();
  private readonly completionOrder: string[] = [];
  private readonly remainingDependencyCounts = new Map<string, number>();
  private readonly readyQueue = new LexicographicalMinHeap();
  private runCancelled = false;
  private isDispatching = false;
  private isFinished = false;
  private resolveRun: ((summary: ExecutionSummary) => void) | undefined;

  constructor(
    graph: ValidatedTaskGraph,
    emitEvent: (event: SchedulerEvent) => void
  ) {
    this.graph = graph;
    this.emitEvent = emitEvent;

    for (const [taskId, node] of graph.nodes) {
      const dependencyCount = node.dependencies.length;
      this.remainingDependencyCounts.set(taskId, dependencyCount);

      if (dependencyCount === 0) {
        this.readyQueue.push(taskId);
      }
    }
  }

  start(): Promise<ExecutionSummary> {
    return new Promise<ExecutionSummary>((resolve) => {
      this.resolveRun = resolve;
      this.dispatchReadyTasks();
      this.finishIfDone();
    });
  }

  cancel(): void {
    if (this.runCancelled) {
      return;
    }

    this.runCancelled = true;
    this.readyQueue.clear();
    this.runController.abort();

    for (const taskId of this.graph.topologicalOrder) {
      if (!this.outcomes.has(taskId) && !this.activeTaskIds.has(taskId)) {
        this.settleTask({
          taskId,
          status: 'cancelled',
          attempts: 0,
        });
      }
    }

    this.finishIfDone();
  }

  private dispatchReadyTasks(): void {
    if (this.isDispatching) {
      return;
    }

    this.isDispatching = true;

    try {
      const concurrency = this.graph.options.concurrency;

      while (
        !this.runCancelled &&
        this.activeTaskIds.size < concurrency &&
        this.readyQueue.size > 0
      ) {
        const taskId = this.readyQueue.pop();

        if (taskId === undefined) {
          break;
        }

        if (this.outcomes.has(taskId) || this.activeTaskIds.has(taskId)) {
          continue;
        }

        const node = this.graph.nodes.get(taskId);

        if (node === undefined) {
          continue;
        }

        this.activeTaskIds.add(taskId);
        void this.executeTask(node);
      }
    } finally {
      this.isDispatching = false;
    }
  }

  private async executeTask(node: ValidatedTaskNode): Promise<void> {
    const maxAttempts = 1 + node.retry.maxRetries;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const context: TaskContext = Object.freeze({
        taskId: node.id,
        attempt,
        signal: this.runController.signal,
        dependencyOutputs: this.buildDependencyOutputs(node),
      });

      this.emitEvent({
        type: 'task:start',
        taskId: node.id,
        attempt,
      });

      let output: unknown;
      let hasError = false;
      let caughtError: unknown;

      try {
        output = await node.run(context);
      } catch (error: unknown) {
        hasError = true;
        caughtError = error;
      }

      if (!hasError) {
        this.handleTaskSucceeded(node, attempt, output);
        return;
      }

      if (this.runCancelled) {
        this.handleTaskCancelled(node.id, attempt);
        return;
      }

      if (attempt <= node.retry.maxRetries) {
        this.emitEvent({
          type: 'task:retry',
          taskId: node.id,
          attempt,
          error: caughtError,
        });

        if (this.runCancelled) {
          this.handleTaskCancelled(node.id, attempt);
          return;
        }

        const completedWait = await waitForRetryDelay(
          node.retry.delayMs,
          this.runController.signal
        );

        if (!completedWait || this.runCancelled) {
          this.handleTaskCancelled(node.id, attempt);
          return;
        }

        continue;
      }

      this.handleTaskFailed(node, attempt, caughtError);
      return;
    }
  }

  private buildDependencyOutputs(
    node: ValidatedTaskNode
  ): Readonly<Record<string, unknown>> {
    const dependencyOutputs: Record<string, unknown> = {};

    for (const dependencyId of node.dependencies) {
      defineReadonlyProperty(
        dependencyOutputs,
        dependencyId,
        this.outputs.get(dependencyId)
      );
    }

    return Object.freeze(dependencyOutputs);
  }

  private handleTaskSucceeded(
    node: ValidatedTaskNode,
    attempts: number,
    output: unknown
  ): void {
    this.outputs.set(node.id, output);
    this.completionOrder.push(node.id);
    this.activeTaskIds.delete(node.id);

    this.settleTask({
      taskId: node.id,
      status: 'succeeded',
      attempts,
      output,
    });

    if (!this.runCancelled) {
      for (const dependentId of node.dependents) {
        if (this.outcomes.has(dependentId)) {
          continue;
        }

        const remaining = this.remainingDependencyCounts.get(dependentId);

        if (remaining === undefined) {
          continue;
        }

        const nextRemaining = remaining - 1;
        this.remainingDependencyCounts.set(dependentId, nextRemaining);

        if (nextRemaining === 0) {
          this.readyQueue.push(dependentId);
        }
      }

      this.dispatchReadyTasks();
    }

    this.finishIfDone();
  }

  private handleTaskCancelled(taskId: string, attempts: number): void {
    this.activeTaskIds.delete(taskId);

    this.settleTask({
      taskId,
      status: 'cancelled',
      attempts,
    });

    this.finishIfDone();
  }

  private handleTaskFailed(
    node: ValidatedTaskNode,
    attempts: number,
    error: unknown
  ): void {
    this.completionOrder.push(node.id);
    this.activeTaskIds.delete(node.id);

    this.settleTask({
      taskId: node.id,
      status: 'failed',
      attempts,
      error,
    });

    if (this.graph.options.failureMode === 'fail-fast') {
      this.cancel();
      return;
    }

    this.skipDependents(node.id);

    if (!this.runCancelled) {
      this.dispatchReadyTasks();
    }

    this.finishIfDone();
  }

  private skipDependents(failedTaskId: string): void {
    const startNode = this.graph.nodes.get(failedTaskId);

    if (startNode === undefined) {
      return;
    }

    const queue: string[] = [...startNode.dependents];
    const visited = new Set<string>(queue);
    let head = 0;

    while (head < queue.length) {
      const dependentId = queue[head];
      head += 1;

      if (dependentId === undefined) {
        continue;
      }

      if (!this.outcomes.has(dependentId) && !this.activeTaskIds.has(dependentId)) {
        this.settleTask({
          taskId: dependentId,
          status: 'skipped',
          attempts: 0,
        });
      }

      const dependentNode = this.graph.nodes.get(dependentId);

      if (dependentNode === undefined) {
        continue;
      }

      for (const nextDependentId of dependentNode.dependents) {
        if (!visited.has(nextDependentId)) {
          visited.add(nextDependentId);
          queue.push(nextDependentId);
        }
      }
    }
  }

  private settleTask(outcome: TaskOutcome): void {
    if (this.outcomes.has(outcome.taskId)) {
      return;
    }

    const frozenOutcome = Object.freeze(outcome);
    this.outcomes.set(outcome.taskId, frozenOutcome);

    this.emitEvent({
      type: 'task:complete',
      taskId: outcome.taskId,
      status: outcome.status,
      attempts: outcome.attempts,
    });
  }

  private finishIfDone(): void {
    if (this.isFinished) {
      return;
    }

    if (
      this.outcomes.size !== this.graph.nodes.size ||
      this.activeTaskIds.size !== 0
    ) {
      return;
    }

    this.isFinished = true;

    const outcomesRecord: Record<string, TaskOutcome> = {};
    let allSucceeded = true;

    for (const taskId of this.graph.topologicalOrder) {
      const outcome = this.outcomes.get(taskId);

      if (outcome !== undefined) {
        defineReadonlyProperty(outcomesRecord, taskId, outcome);

        if (outcome.status !== 'succeeded') {
          allSucceeded = false;
        }
      } else {
        allSucceeded = false;
      }
    }

    const summary: ExecutionSummary = {
      succeeded: allSucceeded,
      outcomes: Object.freeze(outcomesRecord),
      completionOrder: Object.freeze([...this.completionOrder]),
    };

    if (this.resolveRun !== undefined) {
      this.resolveRun(summary);
    }
  }
}

export class DagScheduler {
  private readonly tasks: readonly TaskDefinition[];
  private readonly options: SchedulerOptions | undefined;
  private readonly subscriptions = new Set<SubscriptionEntry>();

  constructor(tasks: readonly TaskDefinition[], options?: SchedulerOptions) {
    this.tasks = Array.isArray(tasks)
      ? tasks.map((task) => cloneTaskDefinition(task))
      : tasks;
    this.options = cloneSchedulerOptions(options);
  }

  validate(): ValidatedTaskGraph {
    return validateTaskGraph(this.tasks, this.options);
  }

  getTopologicalOrder(): string[] {
    return [...this.validate().topologicalOrder];
  }

  subscribe(listener: SchedulerEventListener): Unsubscribe {
    const entry: SubscriptionEntry = { listener };
    this.subscriptions.add(entry);
    let isActive = true;

    return () => {
      if (!isActive) {
        return;
      }

      isActive = false;
      this.subscriptions.delete(entry);
    };
  }

  async run(runOptions?: RunOptions): Promise<ExecutionSummary> {
    const graph = this.validate();

    if (graph.nodes.size === 0) {
      return {
        succeeded: true,
        outcomes: Object.freeze({}),
        completionOrder: Object.freeze([]),
      };
    }

    const schedulerSignal = graph.options.signal;
    const perRunSignal = runOptions?.signal;

    if (schedulerSignal?.aborted === true || perRunSignal?.aborted === true) {
      const outcomesRecord: Record<string, TaskOutcome> = {};

      for (const taskId of graph.topologicalOrder) {
        const outcome: TaskOutcome = Object.freeze({
          taskId,
          status: 'cancelled',
          attempts: 0,
        });

        defineReadonlyProperty(outcomesRecord, taskId, outcome);

        this.emitEvent({
          type: 'task:complete',
          taskId,
          status: 'cancelled',
          attempts: 0,
        });
      }

      return {
        succeeded: false,
        outcomes: Object.freeze(outcomesRecord),
        completionOrder: Object.freeze([]),
      };
    }

    const execution = new SchedulerRun(graph, (event) => {
      this.emitEvent(event);
    });

    const onExternalAbort = () => {
      execution.cancel();
    };

    if (schedulerSignal !== undefined) {
      schedulerSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    if (perRunSignal !== undefined && perRunSignal !== schedulerSignal) {
      perRunSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      return await execution.start();
    } finally {
      if (schedulerSignal !== undefined) {
        schedulerSignal.removeEventListener('abort', onExternalAbort);
      }

      if (perRunSignal !== undefined && perRunSignal !== schedulerSignal) {
        perRunSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  private emitEvent(event: SchedulerEvent): void {
    const snapshot = [...this.subscriptions];

    for (const entry of snapshot) {
      if (!this.subscriptions.has(entry)) {
        continue;
      }

      try {
        entry.listener(event);
      } catch {
        // Isolate listener failures so scheduler state remains consistent.
      }
    }
  }
}
