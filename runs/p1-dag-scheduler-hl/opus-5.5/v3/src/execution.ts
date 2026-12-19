import { insertSorted } from './ordering.ts';
import type { ExecutionPlan, PlannedTask } from './plan.ts';
import type { RunResult, SchedulerListener, TaskResult } from './types.ts';

/**
 * Runs every task of a plan once, honouring dependencies, the concurrency
 * limit, retries, the failure mode and cancellation by any of `signals`.
 */
export function execute(
  plan: ExecutionPlan,
  signals: readonly AbortSignal[],
  emit: SchedulerListener,
): Promise<RunResult> {
  return new Execution(plan, emit).start(signals);
}

class Execution {
  private readonly plan: ExecutionPlan;
  private readonly emit: SchedulerListener;
  private readonly controller = new AbortController();
  private readonly results = new Map<string, TaskResult>();
  private readonly completionOrder: string[] = [];
  private readonly outputs = new Map<string, unknown>();
  /** Unsucceeded dependency count of every task that has not started. */
  private readonly waiting = new Map<string, number>();
  /** Tasks with all dependencies succeeded, in ascending ID order. */
  private readonly ready: string[] = [];
  private active = 0;
  private finish: (result: RunResult) => void = () => {};

  constructor(plan: ExecutionPlan, emit: SchedulerListener) {
    this.plan = plan;
    this.emit = emit;
  }

  start(signals: readonly AbortSignal[]): Promise<RunResult> {
    const done = new Promise<RunResult>((resolve) => {
      this.finish = resolve;
    });

    const onAbort = (): void => this.cancel();
    for (const signal of signals) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
    void done.then(() => {
      for (const signal of signals) {
        signal.removeEventListener('abort', onAbort);
      }
    });

    for (const id of this.plan.order) {
      const count = this.plan.tasks.get(id)!.dependencies.length;
      this.waiting.set(id, count);
      if (count === 0) {
        insertSorted(this.ready, id);
      }
    }

    if (signals.some((signal) => signal.aborted)) {
      this.cancel();
    } else {
      this.dispatch();
    }

    this.finishIfSettled();
    return done;
  }

  private get cancelled(): boolean {
    return this.controller.signal.aborted;
  }

  private dispatch(): void {
    while (!this.cancelled && this.active < this.plan.concurrency && this.ready.length > 0) {
      const id = this.ready.shift()!;
      this.waiting.delete(id);
      this.active += 1;
      void this.runTask(this.plan.tasks.get(id)!);
    }
  }

  private async runTask(task: PlannedTask): Promise<void> {
    const result = await this.attempt(task);
    this.active -= 1;

    if (result.status === 'succeeded') {
      this.outputs.set(task.id, result.output);
      this.completionOrder.push(task.id);
      this.release(task);
    } else if (result.status === 'failed') {
      this.completionOrder.push(task.id);
    }
    this.settle(result);

    if (result.status === 'failed') {
      if (this.plan.failureMode === 'fail-fast') {
        this.cancel();
      } else {
        this.skipDependents(task);
      }
    }

    this.dispatch();
    this.finishIfSettled();
  }

  /** Invokes a task until it succeeds, runs out of retries or the run is cancelled. */
  private async attempt(task: PlannedTask): Promise<TaskResult> {
    const dependencies: Record<string, unknown> = Object.create(null);
    for (const dep of task.dependencies) {
      dependencies[dep] = this.outputs.get(dep);
    }
    Object.freeze(dependencies);

    const signal = this.controller.signal;
    for (let attempt = 1; ; attempt += 1) {
      this.emit({ type: 'taskStart', taskId: task.id, attempt });
      try {
        const output = await task.run({ taskId: task.id, attempt, signal, dependencies });
        return { taskId: task.id, status: 'succeeded', attempts: attempt, output };
      } catch (error) {
        if (this.cancelled) {
          return { taskId: task.id, status: 'cancelled', attempts: attempt };
        }

        if (attempt > task.maxRetries) {
          return { taskId: task.id, status: 'failed', attempts: attempt, error };
        }

        this.emit({ type: 'taskRetry', taskId: task.id, attempt, error });
        if (!(await wait(task.delayMs, signal))) {
          return { taskId: task.id, status: 'cancelled', attempts: attempt };
        }
      }
    }
  }

  /** Moves dependents whose dependencies have all succeeded to the ready queue. */
  private release(task: PlannedTask): void {
    for (const dependent of task.dependents) {
      const count = this.waiting.get(dependent);
      if (count === undefined) {
        continue;
      }

      this.waiting.set(dependent, count - 1);
      if (count === 1) {
        insertSorted(this.ready, dependent);
      }
    }
  }

  /** Settles every direct and transitive dependent of a failed task as skipped. */
  private skipDependents(task: PlannedTask): void {
    const blocked = new Set<string>();
    const pending = [...task.dependents];
    while (pending.length > 0) {
      const id = pending.pop()!;
      if (!blocked.has(id) && this.waiting.has(id)) {
        blocked.add(id);
        pending.push(...this.plan.tasks.get(id)!.dependents);
      }
    }

    for (const id of this.plan.order) {
      if (blocked.has(id)) {
        this.waiting.delete(id);
        this.settle({ taskId: id, status: 'skipped', attempts: 0 });
      }
    }
  }

  /** Aborts the run and settles every task that has not started as cancelled. */
  private cancel(): void {
    if (this.cancelled) {
      return;
    }
    this.controller.abort();

    this.ready.length = 0;
    const unstarted = new Set(this.waiting.keys());
    this.waiting.clear();
    for (const id of this.plan.order) {
      if (unstarted.has(id)) {
        this.settle({ taskId: id, status: 'cancelled', attempts: 0 });
      }
    }
  }

  private settle(result: TaskResult): void {
    this.results.set(result.taskId, result);
    this.emit({ type: 'taskComplete', taskId: result.taskId, status: result.status, attempts: result.attempts });
  }

  private finishIfSettled(): void {
    if (this.results.size < this.plan.order.length) {
      return;
    }

    const results = new Map<string, TaskResult>();
    for (const id of this.plan.order) {
      results.set(id, this.results.get(id)!);
    }
    this.finish({
      success: [...results.values()].every((result) => result.status === 'succeeded'),
      results,
      completionOrder: this.completionOrder,
    });
  }
}

/** Resolves true after `ms`, or false as soon as `signal` aborts. */
function wait(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
