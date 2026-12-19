import { insertSorted } from './ordering.ts';
import type {
  FailureMode,
  RunSummary,
  SchedulerEvent,
  TaskDefinition,
  TaskOutcome,
  TaskStatus,
} from './types.ts';

export interface RunSettings {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  /** External signals; aborting any of them cancels the run. */
  readonly signals: readonly AbortSignal[];
  readonly emit: (event: SchedulerEvent) => void;
}

/** Executes an already validated task graph whose IDs are listed in topological `order`. */
export function executeRun(
  tasks: readonly TaskDefinition[],
  order: readonly string[],
  settings: RunSettings,
): Promise<RunSummary> {
  return new Run(tasks, order, settings).execute();
}

/** Mutable state of a single execution; one instance per run. */
class Run {
  readonly #order: readonly string[];
  readonly #settings: RunSettings;
  readonly #definitions = new Map<string, TaskDefinition>();
  readonly #dependencies = new Map<string, string[]>();
  readonly #dependents = new Map<string, string[]>();
  readonly #remaining = new Map<string, number>();
  readonly #controller = new AbortController();
  readonly #started = new Set<string>();
  readonly #outcomes = new Map<string, TaskOutcome>();
  readonly #completionOrder: string[] = [];
  #ready: string[] = [];
  #active = 0;
  #finish: (() => void) | undefined;

  constructor(tasks: readonly TaskDefinition[], order: readonly string[], settings: RunSettings) {
    this.#order = order;
    this.#settings = settings;

    for (const task of tasks) {
      const deps = [...new Set(task.dependsOn ?? [])];
      this.#definitions.set(task.id, task);
      this.#dependencies.set(task.id, deps);
      this.#remaining.set(task.id, deps.length);
      this.#dependents.set(task.id, []);
    }
    for (const [id, deps] of this.#dependencies) {
      for (const dep of deps) {
        this.#dependents.get(dep)?.push(id);
      }
    }
  }

  execute(): Promise<RunSummary> {
    return new Promise((resolve) => {
      const unlink = this.#linkSignals();
      this.#finish = () => {
        unlink();
        resolve(this.#summarize());
      };

      this.#ready = this.#order.filter((id) => this.#remaining.get(id) === 0);
      this.#controller.signal.addEventListener('abort', () => this.#cancelPending(), { once: true });
      if (this.#controller.signal.aborted) {
        this.#cancelPending();
      }
      this.#dispatch();
      this.#checkDone();
    });
  }

  /** Forwards aborts of the external signals to the run's controller; returns a cleanup function. */
  #linkSignals(): () => void {
    const abort = (event: Event) => this.#controller.abort((event.target as AbortSignal).reason);
    const linked: AbortSignal[] = [];
    for (const signal of this.#settings.signals) {
      if (signal.aborted) {
        this.#controller.abort(signal.reason);
        break;
      }
      signal.addEventListener('abort', abort, { once: true });
      linked.push(signal);
    }

    return () => {
      for (const signal of linked) {
        signal.removeEventListener('abort', abort);
      }
    };
  }

  #dispatch(): void {
    while (!this.#controller.signal.aborted && this.#active < this.#settings.concurrency && this.#ready.length > 0) {
      const id = this.#ready.shift() as string;
      this.#active += 1;
      this.#started.add(id);
      void this.#runTask(id);
    }
  }

  async #runTask(id: string): Promise<void> {
    const task = this.#definitions.get(id) as TaskDefinition;
    const maxRetries = task.retry?.maxRetries ?? 0;
    const delayMs = task.retry?.delayMs ?? 0;
    const { signal } = this.#controller;

    for (let attempt = 1; ; attempt += 1) {
      this.#settings.emit({ type: 'taskStart', taskId: id, attempt });
      try {
        const output = await task.run({ taskId: id, attempt, signal, dependencyOutputs: this.#collectOutputs(id) });
        this.#complete({ taskId: id, status: 'succeeded', attempts: attempt, output });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.#complete({ taskId: id, status: 'cancelled', attempts: attempt });
          return;
        }
        if (attempt > maxRetries) {
          this.#complete({ taskId: id, status: 'failed', attempts: attempt, error });
          return;
        }

        this.#settings.emit({ type: 'taskRetry', taskId: id, attempt, error });
        if (!(await wait(delayMs, signal))) {
          this.#complete({ taskId: id, status: 'cancelled', attempts: attempt });
          return;
        }
      }
    }
  }

  /** A fresh map per invocation, so a task cannot alter what other tasks or attempts see. */
  #collectOutputs(id: string): ReadonlyMap<string, unknown> {
    const deps = this.#dependencies.get(id) ?? [];
    return new Map(deps.map((dep) => [dep, this.#outcomes.get(dep)?.output]));
  }

  /** Settles a task that was started, then reacts to its outcome and schedules more work. */
  #complete(outcome: TaskOutcome): void {
    this.#active -= 1;
    this.#settle(outcome);

    if (outcome.status === 'succeeded') {
      this.#release(outcome.taskId);
    } else if (outcome.status === 'failed') {
      if (this.#settings.failureMode === 'fail-fast') {
        this.#controller.abort(outcome.error);
      } else {
        this.#skipDependents(outcome.taskId);
      }
    }

    this.#dispatch();
    this.#checkDone();
  }

  #settle(outcome: TaskOutcome): void {
    this.#outcomes.set(outcome.taskId, outcome);
    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      this.#completionOrder.push(outcome.taskId);
    }
    this.#settings.emit({
      type: 'taskComplete',
      taskId: outcome.taskId,
      status: outcome.status,
      attempts: outcome.attempts,
    });
  }

  #release(id: string): void {
    for (const dependent of this.#dependents.get(id) ?? []) {
      const count = (this.#remaining.get(dependent) ?? 0) - 1;
      this.#remaining.set(dependent, count);
      if (count === 0 && !this.#outcomes.has(dependent)) {
        insertSorted(this.#ready, dependent);
      }
    }
  }

  #skipDependents(id: string): void {
    const affected = new Set<string>();
    const stack = [id];
    while (stack.length > 0) {
      for (const dependent of this.#dependents.get(stack.pop() as string) ?? []) {
        if (!affected.has(dependent)) {
          affected.add(dependent);
          stack.push(dependent);
        }
      }
    }

    this.#settleUnstarted('skipped', (task) => affected.has(task));
  }

  #cancelPending(): void {
    this.#ready = [];
    this.#settleUnstarted('cancelled', () => true);
    this.#checkDone();
  }

  /** Settles matching tasks that never started and are not yet terminal, in topological order. */
  #settleUnstarted(status: TaskStatus, matches: (id: string) => boolean): void {
    for (const id of this.#order) {
      if (!this.#started.has(id) && !this.#outcomes.has(id) && matches(id)) {
        this.#settle({ taskId: id, status, attempts: 0 });
      }
    }
  }

  #checkDone(): void {
    if (this.#outcomes.size < this.#order.length || this.#finish === undefined) {
      return;
    }

    const finish = this.#finish;
    this.#finish = undefined;
    finish();
  }

  #summarize(): RunSummary {
    const tasks = new Map(this.#order.map((id) => [id, this.#outcomes.get(id) as TaskOutcome]));
    return {
      success: [...tasks.values()].every((outcome) => outcome.status === 'succeeded'),
      tasks,
      completionOrder: [...this.#completionOrder],
    };
  }
}

/** Resolves `true` after `ms`, or `false` as soon as `signal` aborts. */
function wait(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const onAbort = () => {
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
