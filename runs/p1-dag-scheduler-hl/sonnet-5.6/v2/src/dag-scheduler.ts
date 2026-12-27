import { InvalidConfigurationError } from './errors.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import { buildTaskGraph, type TaskGraph, type TaskNode } from './task-graph.ts';
import type {
  ExecutionSummary,
  FailureMode,
  RunOptions,
  SchedulerEvent,
  SchedulerEventListener,
  SchedulerOptions,
  TaskDefinition,
  TaskOutcome,
} from './types.ts';

// Longer timer delays overflow and fire almost immediately.
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

export class DagScheduler {
  private readonly taskDefinitions: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;
  private readonly subscriptions = new Set<{ listener: SchedulerEventListener }>();

  constructor(taskDefinitions: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.taskDefinitions = taskDefinitions;
    this.options = options;
  }

  getTopologicalOrder(): string[] {
    return this.buildValidatedGraph().taskGraph.topologicalTaskIds;
  }

  async run(runOptions: RunOptions = {}): Promise<ExecutionSummary> {
    const { taskGraph, concurrency, failureMode } = this.buildValidatedGraph();
    const externalSignals = [this.options.signal, runOptions.signal].filter((signal) => signal !== undefined);
    const execution = new TaskGraphExecution(taskGraph, concurrency, failureMode, externalSignals, (event) =>
      this.notifyListeners(event),
    );
    return execution.execute();
  }

  subscribe(listener: SchedulerEventListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  private buildValidatedGraph(): { taskGraph: TaskGraph; concurrency: number; failureMode: FailureMode } {
    const { concurrency = Infinity, failureMode = 'fail-fast' } = this.options;
    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigurationError('concurrency', `${concurrency} must be Infinity or an integer >= 1`);
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigurationError('failureMode', `unknown mode "${failureMode}"`);
    }
    return { taskGraph: buildTaskGraph(this.taskDefinitions), concurrency, failureMode };
  }

  // A throwing listener must not disturb the run or starve the other listeners.
  private notifyListeners(event: SchedulerEvent): void {
    for (const { listener } of [...this.subscriptions]) {
      try {
        listener({ ...event });
      } catch {
        // Listener failures are deliberately ignored.
      }
    }
  }
}

/** The state of a single run. */
class TaskGraphExecution {
  private readonly taskGraph: TaskGraph;
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly notify: SchedulerEventListener;
  private readonly failureController = new AbortController();
  private readonly signal: AbortSignal;
  private readonly readyQueue = new TaskIdQueue();
  private readonly pendingDependencyCountByTaskId = new Map<string, number>();
  private readonly outcomesByTaskId = new Map<string, TaskOutcome>();
  private readonly completionOrder: string[] = [];
  private activeTaskCount = 0;

  constructor(
    taskGraph: TaskGraph,
    concurrency: number,
    failureMode: FailureMode,
    externalSignals: AbortSignal[],
    notify: SchedulerEventListener,
  ) {
    this.taskGraph = taskGraph;
    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.notify = notify;
    this.signal = AbortSignal.any([this.failureController.signal, ...externalSignals]);
  }

  async execute(): Promise<ExecutionSummary> {
    for (const taskNode of this.taskGraph.taskNodesById.values()) {
      this.pendingDependencyCountByTaskId.set(taskNode.id, taskNode.dependencyIds.length);
      if (taskNode.dependencyIds.length === 0) {
        this.readyQueue.push(taskNode.id);
      }
    }

    await new Promise<void>((resolve) => this.dispatchReadyTasks(resolve));

    this.cancelRemainingTasks();
    const succeeded = [...this.outcomesByTaskId.values()].every((outcome) => outcome.status === 'succeeded');
    return { succeeded, outcomesByTaskId: this.outcomesByTaskId, completionOrder: this.completionOrder };
  }

  private dispatchReadyTasks(finishDispatching: () => void): void {
    while (!this.signal.aborted && this.activeTaskCount < this.concurrency && this.readyQueue.size > 0) {
      const taskNode = this.taskGraph.taskNodesById.get(this.readyQueue.pop()!)!;
      this.activeTaskCount += 1;

      // Settling is always asynchronous, so dispatching never re-enters itself.
      void this.runAttempts(taskNode).then((outcome) => {
        this.activeTaskCount -= 1;
        this.settleTask(taskNode, outcome);
        this.dispatchReadyTasks(finishDispatching);
      });
    }

    if (this.activeTaskCount === 0) {
      finishDispatching();
    }
  }

  private async runAttempts(taskNode: TaskNode): Promise<TaskOutcome> {
    const taskId = taskNode.id;
    const dependencyOutputs = Object.freeze(
      Object.fromEntries(taskNode.dependencyIds.map((id) => [id, this.outcomesByTaskId.get(id)!.output])),
    );

    let attempts = 0;
    while (true) {
      this.notify({ type: 'task-start', taskId, attempt: attempts + 1 });
      // A start listener may have cancelled the run.
      if (this.signal.aborted) {
        return { taskId, status: 'cancelled', attempts };
      }

      attempts += 1;
      try {
        const output = await taskNode.runTask({ taskId, attempt: attempts, signal: this.signal, dependencyOutputs });
        return { taskId, status: 'succeeded', attempts, output };
      } catch (error) {
        if (this.signal.aborted) {
          return { taskId, status: 'cancelled', attempts };
        }
        if (attempts > taskNode.maxRetries) {
          return { taskId, status: 'failed', attempts, error };
        }
        this.notify({ type: 'task-retry', taskId, attempt: attempts, error });
      }

      await waitUnlessAborted(taskNode.retryDelayMs, this.signal);
      if (this.signal.aborted) {
        return { taskId, status: 'cancelled', attempts };
      }
    }
  }

  // Updates all run state before aborting or notifying, since both call into caller code.
  private settleTask(taskNode: TaskNode, outcome: TaskOutcome): void {
    this.outcomesByTaskId.set(outcome.taskId, outcome);
    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      this.completionOrder.push(outcome.taskId);
    }

    let skippedOutcomes: TaskOutcome[] = [];
    if (outcome.status === 'succeeded') {
      this.releaseDependents(taskNode);
    } else if (outcome.status === 'failed') {
      if (this.failureMode === 'fail-fast') {
        this.failureController.abort();
      } else {
        skippedOutcomes = this.skipDependents(taskNode);
      }
    }

    this.notifyCompletion(outcome);
    skippedOutcomes.forEach((skippedOutcome) => this.notifyCompletion(skippedOutcome));
  }

  private releaseDependents(taskNode: TaskNode): void {
    for (const dependentId of taskNode.dependentIds) {
      const pendingCount = this.pendingDependencyCountByTaskId.get(dependentId)! - 1;
      this.pendingDependencyCountByTaskId.set(dependentId, pendingCount);
      if (pendingCount === 0) {
        this.readyQueue.push(dependentId);
      }
    }
  }

  private skipDependents(failedTaskNode: TaskNode): TaskOutcome[] {
    const skippedOutcomes: TaskOutcome[] = [];
    const unvisitedIds = [...failedTaskNode.dependentIds];

    let taskId: string | undefined;
    while ((taskId = unvisitedIds.pop()) !== undefined) {
      if (this.outcomesByTaskId.has(taskId)) {
        continue;
      }
      const outcome: TaskOutcome = { taskId, status: 'skipped', attempts: 0 };
      this.outcomesByTaskId.set(taskId, outcome);
      skippedOutcomes.push(outcome);
      for (const dependentId of this.taskGraph.taskNodesById.get(taskId)!.dependentIds) {
        unvisitedIds.push(dependentId);
      }
    }

    return skippedOutcomes;
  }

  private cancelRemainingTasks(): void {
    for (const taskId of this.taskGraph.topologicalTaskIds) {
      if (!this.outcomesByTaskId.has(taskId)) {
        const outcome: TaskOutcome = { taskId, status: 'cancelled', attempts: 0 };
        this.outcomesByTaskId.set(taskId, outcome);
        this.notifyCompletion(outcome);
      }
    }
  }

  private notifyCompletion({ taskId, status, attempts }: TaskOutcome): void {
    this.notify({ type: 'task-complete', taskId, status, attempts });
  }
}

function waitUnlessAborted(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let remainingDelayMs = delayMs;
    let timer: ReturnType<typeof setTimeout>;
    const finishWaiting = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finishWaiting);
      resolve();
    };
    const scheduleTimer = () => {
      const timerDelayMs = Math.min(remainingDelayMs, MAX_TIMER_DELAY_MS);
      remainingDelayMs -= timerDelayMs;
      timer = setTimeout(remainingDelayMs > 0 ? scheduleTimer : finishWaiting, timerDelayMs);
    };

    signal.addEventListener('abort', finishWaiting);
    scheduleTimer();
  });
}
