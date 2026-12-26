import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { validateGraph, validateRetryPolicy, validateTaskId } from './graph.ts';
import { IdHeap } from './id-heap.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
  TaskStatus,
} from './types.ts';

/** Longest delay `setTimeout` accepts before it overflows and fires immediately. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

type EventListener = (event: RunEvent) => void;

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly signal: AbortSignal | undefined;
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly subscriptions = new Set<{ readonly listener: EventListener }>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError('failureMode', "failureMode must be 'fail-fast' or 'continue-on-error'");
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);
    if (this.tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    validateRetryPolicy(task.retry);

    // Copy the definition so later changes by the caller cannot affect runs.
    this.tasks.set(task.id, {
      id: task.id,
      deps: [...new Set(task.deps)],
      retry: task.retry && { ...task.retry },
      run: (ctx) => task.run(ctx),
    });
    return this;
  }

  /** Listeners are observers: an error thrown by one is ignored and never affects the run. */
  onEvent(listener: EventListener): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  validate(): void {
    validateGraph([...this.tasks.values()]);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const externalSignals = [this.signal, signal].filter((candidate) => candidate !== undefined);
    const execution = new RunExecution({
      tasks: [...this.tasks.values()],
      concurrency: this.concurrency,
      failureMode: this.failureMode,
      externalSignals,
      emit: (event) => this.emit(event),
    });
    return execution.start();
  }

  private emit(event: RunEvent): void {
    for (const subscription of [...this.subscriptions]) {
      // An earlier listener may have removed this one while handling the event.
      if (!this.subscriptions.has(subscription)) {
        continue;
      }

      try {
        subscription.listener(event);
      } catch {
        // See onEvent: listener errors are ignored.
      }
    }
  }
}

interface TaskNode {
  readonly task: TaskDefinition;
  readonly dependents: TaskNode[];
  unmetDependencyCount: number;
  status: TaskStatus;
  /** Number of times the task's `run` has been invoked. */
  attempts: number;
}

interface RunExecutionConfig {
  readonly tasks: readonly TaskDefinition[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly externalSignals: readonly AbortSignal[];
  readonly emit: EventListener;
}

/**
 * State of a single run over an already validated graph.
 *
 * Event listeners, tasks and abort handlers may synchronously abort the run, so
 * state is updated before calling them and re-checked afterwards.
 */
class RunExecution {
  private readonly config: RunExecutionConfig;
  private readonly nodes: ReadonlyMap<string, TaskNode>;
  private readonly readyIds = new IdHeap();
  private readonly abortController = new AbortController();
  private readonly results = new Map<string, TaskResult>();
  private readonly order: string[] = [];
  private runningCount = 0;
  private resolveAllSettled: () => void = () => {};

  constructor(config: RunExecutionConfig) {
    this.config = config;
    this.nodes = buildTaskNodes(config.tasks);
  }

  async start(): Promise<RunSummary> {
    if (this.nodes.size > 0) {
      await this.executeAllTasks();
    }

    const results = [...this.results.values()];
    return {
      succeeded: results.every((result) => result.status === 'succeeded'),
      results: this.results,
      order: this.order,
    };
  }

  private async executeAllTasks(): Promise<void> {
    const { externalSignals } = this.config;
    const allSettled = new Promise<void>((resolve) => {
      this.resolveAllSettled = resolve;
    });

    const abortFromExternalSignal = (event: Event): void => {
      this.abort((event.target as AbortSignal).reason);
    };
    for (const signal of externalSignals) {
      signal.addEventListener('abort', abortFromExternalSignal);
    }

    const abortedSignal = externalSignals.find((signal) => signal.aborted);
    if (abortedSignal) {
      this.abort(abortedSignal.reason);
    } else {
      for (const [taskId, node] of this.nodes) {
        if (node.unmetDependencyCount === 0) {
          this.readyIds.push(taskId);
        }
      }
      this.startReadyTasks();
    }

    await allSettled;

    for (const signal of externalSignals) {
      signal.removeEventListener('abort', abortFromExternalSignal);
    }
  }

  private get isAborted(): boolean {
    return this.abortController.signal.aborted;
  }

  private abort(reason: unknown): void {
    this.abortController.abort(reason);
    this.cancelPendingTasks();
  }

  private startReadyTasks(): void {
    while (!this.isAborted && this.runningCount < this.config.concurrency) {
      const taskId = this.readyIds.pop();
      if (taskId === undefined) {
        return;
      }

      void this.executeTask(this.nodes.get(taskId)!);
    }
  }

  /** Holds one concurrency slot until the task settles, including its retry delays. */
  private async executeTask(node: TaskNode): Promise<void> {
    node.status = 'running';
    this.runningCount++;

    await this.runAttempts(node);

    this.runningCount--;
    this.startReadyTasks();
  }

  private async runAttempts(node: TaskNode): Promise<void> {
    const { id: taskId, retry, run } = node.task;
    const { signal } = this.abortController;
    const maxRetries = retry?.maxRetries ?? 0;
    let lastFailure: { readonly error?: unknown } = {};

    for (let attempt = 1; ; attempt++) {
      this.config.emit({ type: 'task:start', taskId, attempt });
      if (this.isAborted) {
        this.settleTask(node, { status: 'cancelled', ...lastFailure });
        return;
      }

      node.attempts = attempt;
      try {
        const value = await run({ taskId, attempt, signal, results: this.collectDependencyValues(node) });
        this.settleTask(node, { status: 'succeeded', value });
        return;
      } catch (error) {
        lastFailure = { error };
      }

      if (!this.isAborted && attempt > maxRetries) {
        this.failTask(node, lastFailure.error);
        return;
      }

      if (!this.isAborted) {
        this.config.emit({ type: 'task:retry', taskId, attempt, error: lastFailure.error });
        await waitUnlessAborted(retry?.delayMs ?? 0, signal);
      }

      if (this.isAborted) {
        this.settleTask(node, { status: 'cancelled', ...lastFailure });
        return;
      }
    }
  }

  private collectDependencyValues(node: TaskNode): ReadonlyMap<string, unknown> {
    const dependencyValues = new Map<string, unknown>();
    for (const dependencyId of node.task.deps ?? []) {
      dependencyValues.set(dependencyId, this.results.get(dependencyId)?.value);
    }
    return dependencyValues;
  }

  private failTask(node: TaskNode, error: unknown): void {
    if (this.config.failureMode === 'fail-fast') {
      this.abortController.abort(error);
      this.settleTask(node, { status: 'failed', error });
      this.cancelPendingTasks();
    } else {
      this.settleTask(node, { status: 'failed', error });
      this.skipDependents(node);
    }
  }

  private cancelPendingTasks(): void {
    for (const node of this.nodes.values()) {
      if (node.status === 'pending') {
        this.settleTask(node, { status: 'cancelled' });
      }
    }
  }

  private skipDependents(failedNode: TaskNode): void {
    const nodesToSkip = [...failedNode.dependents];
    // The array grows while it is iterated, which walks the transitive dependents breadth-first.
    for (const node of nodesToSkip) {
      if (node.status !== 'pending') {
        continue;
      }

      this.settleTask(node, { status: 'skipped' });
      for (const dependent of node.dependents) {
        nodesToSkip.push(dependent);
      }
    }
  }

  private settleTask(node: TaskNode, outcome: Pick<TaskResult, 'status' | 'value' | 'error'>): void {
    const { attempts } = node;
    const { id: taskId } = node.task;
    const { status } = outcome;

    node.status = status;
    this.results.set(taskId, { id: taskId, attempts, ...outcome });
    if (status === 'succeeded' || status === 'failed') {
      this.order.push(taskId);
    }
    if (status === 'succeeded') {
      this.markDependencyMet(node.dependents);
    }

    this.config.emit({ type: 'task:complete', taskId, status, attempts });

    if (this.results.size === this.nodes.size) {
      this.resolveAllSettled();
    }
  }

  private markDependencyMet(dependents: readonly TaskNode[]): void {
    for (const dependent of dependents) {
      dependent.unmetDependencyCount--;
      if (dependent.unmetDependencyCount === 0 && dependent.status === 'pending') {
        this.readyIds.push(dependent.task.id);
      }
    }
  }
}

function buildTaskNodes(tasks: readonly TaskDefinition[]): ReadonlyMap<string, TaskNode> {
  const nodes = new Map<string, TaskNode>();
  for (const task of tasks) {
    nodes.set(task.id, {
      task,
      dependents: [],
      unmetDependencyCount: task.deps?.length ?? 0,
      status: 'pending',
      attempts: 0,
    });
  }

  for (const node of nodes.values()) {
    for (const dependencyId of node.task.deps ?? []) {
      nodes.get(dependencyId)!.dependents.push(node);
    }
  }
  return nodes;
}

/** Resolves after `delayMs`, or as soon as `signal` aborts. */
function waitUnlessAborted(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    let remainingMs = delayMs;
    let timer: ReturnType<typeof setTimeout>;

    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };

    const scheduleTimer = (): void => {
      const timerDelayMs = Math.min(remainingMs, MAX_TIMER_DELAY_MS);
      remainingMs -= timerDelayMs;
      timer = setTimeout(remainingMs > 0 ? scheduleTimer : finish, timerDelayMs);
    };

    signal.addEventListener('abort', finish);
    scheduleTimer();
  });
}
