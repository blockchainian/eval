export type FailureMode = 'fail-fast' | 'continue-on-error';
export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => unknown;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
}

interface OutcomeBase {
  readonly taskId: string;
  readonly attempts: number;
}

export type TaskOutcome = OutcomeBase & (
  | { readonly status: 'succeeded'; readonly output: unknown }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'skipped' | 'cancelled' }
);

export interface ExecutionSummary {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskOutcome>;
  readonly completionOrder: readonly string[];
}

export type LifecycleEvent =
  | { readonly type: 'start'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'retry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'completion'; readonly taskId: string; readonly status: TaskStatus; readonly attempts: number };

export type ValidationIssue =
  | { readonly code: 'invalid-configuration'; readonly setting: string; readonly taskId?: string }
  | { readonly code: 'duplicate-task-id'; readonly taskId: string }
  | { readonly code: 'unknown-dependency'; readonly taskId: string; readonly dependencyId: string }
  | { readonly code: 'dependency-cycle'; readonly cycle: readonly string[] };

export class ValidationError extends Error {
  readonly issue: ValidationIssue;

  constructor(issue: ValidationIssue) {
    let message: string;

    switch (issue.code) {
      case 'invalid-configuration':
        message = 'Invalid ' + issue.setting;
        if (issue.taskId !== undefined) {
          message += ' for task ' + JSON.stringify(issue.taskId);
        }
        break;
      case 'duplicate-task-id':
        message = 'Duplicate task ID ' + JSON.stringify(issue.taskId);
        break;
      case 'unknown-dependency':
        message = 'Task ' + JSON.stringify(issue.taskId) +
          ' has unknown dependency ' + JSON.stringify(issue.dependencyId);
        break;
      case 'dependency-cycle':
        message = 'Dependency cycle ' + JSON.stringify(issue.cycle);
        break;
    }

    super(message);
    this.name = 'ValidationError';
    this.issue = issue;
  }
}

interface Task {
  id: string;
  dependencies: string[];
  dependents: string[];
  maxRetries: number;
  delayMs: number;
  invoke: TaskDefinition['run'];
}

interface Graph {
  tasks: Map<string, Task>;
  order: string[];
  concurrency: number;
  failureMode: FailureMode;
}

class ReadyQueue {
  private readonly ids: string[] = [];

  get size(): number {
    return this.ids.length;
  }

  add(id: string): void {
    let index = this.ids.length;
    this.ids.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.ids[parent]! <= id) {
        break;
      }

      this.ids[index] = this.ids[parent]!;
      index = parent;
    }

    this.ids[index] = id;
  }

  take(): string {
    const first = this.ids[0]!;
    const last = this.ids.pop()!;
    if (this.ids.length === 0) {
      return first;
    }

    let index = 0;
    while (index * 2 + 1 < this.ids.length) {
      let child = index * 2 + 1;
      if (child + 1 < this.ids.length && this.ids[child + 1]! < this.ids[child]!) {
        child++;
      }
      if (last <= this.ids[child]!) {
        break;
      }

      this.ids[index] = this.ids[child]!;
      index = child;
    }

    this.ids[index] = last;
    return first;
  }
}

function findCycle(tasks: Map<string, Task>, remaining: Map<string, number>): string[] {
  const seen = new Set<string>();
  const positions = new Map<string, number>();
  const path: { id: string; next: number }[] = [];

  for (const root of [...tasks.keys()].sort()) {
    if (remaining.get(root) === 0 || seen.has(root)) {
      continue;
    }

    path.push({ id: root, next: 0 });
    positions.set(root, 0);
    seen.add(root);

    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const dependencies = tasks.get(frame.id)!.dependencies;
      if (frame.next === dependencies.length) {
        path.pop();
        positions.delete(frame.id);
        continue;
      }

      const dependency = dependencies[frame.next++]!;
      const position = positions.get(dependency);
      if (position !== undefined) {
        return [...path.slice(position).map(({ id }) => id), dependency];
      }

      if (remaining.get(dependency) !== 0 && !seen.has(dependency)) {
        positions.set(dependency, path.length);
        path.push({ id: dependency, next: 0 });
        seen.add(dependency);
      }
    }
  }

  throw new Error('Unresolved dependencies without a cycle');
}

function buildGraph(definitions: readonly TaskDefinition[], options: SchedulerOptions): Graph {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'concurrency' });
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'failureMode' });
  }

  const tasks = new Map<string, Task>();
  for (const definition of definitions) {
    const { id, dependencies = [], retry, run } = definition;
    if (typeof id !== 'string' || id.trim().length === 0) {
      throw new ValidationError({ code: 'invalid-configuration', setting: 'task ID' });
    }
    if (tasks.has(id)) {
      throw new ValidationError({ code: 'duplicate-task-id', taskId: id });
    }

    const maxRetries = retry === undefined ? 0 : retry?.maxRetries;
    const delayMs = retry?.delayMs === undefined ? 0 : retry.delayMs;
    if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new ValidationError({ code: 'invalid-configuration', setting: 'retry.maxRetries', taskId: id });
    }
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new ValidationError({ code: 'invalid-configuration', setting: 'retry.delayMs', taskId: id });
    }

    tasks.set(id, {
      id, dependencies: [...new Set(dependencies)], dependents: [], maxRetries, delayMs, invoke: run,
    });
  }

  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();
  for (const task of tasks.values()) {
    for (const dependencyId of task.dependencies) {
      const dependency = tasks.get(dependencyId);
      if (dependency === undefined) {
        throw new ValidationError({ code: 'unknown-dependency', taskId: task.id, dependencyId });
      }

      dependency.dependents.push(task.id);
    }

    remaining.set(task.id, task.dependencies.length);
    if (task.dependencies.length === 0) {
      ready.add(task.id);
    }
  }

  const order: string[] = [];
  while (ready.size > 0) {
    const id = ready.take();
    order.push(id);

    for (const dependent of tasks.get(id)!.dependents) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.add(dependent);
      }
    }
  }

  if (order.length !== tasks.size) {
    throw new ValidationError({ code: 'dependency-cycle', cycle: findCycle(tasks, remaining) });
  }

  return { tasks, order, concurrency, failureMode };
}

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const started = performance.now();
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(): void {
      const remaining = delayMs - (performance.now() - started);
      if (remaining <= 0) {
        finish();
        return;
      }

      // Node clamps timeouts above the signed 32-bit limit to 1 ms.
      timer = setTimeout(schedule, Math.min(Math.ceil(remaining), 2_147_483_647));
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}

export class DagScheduler {
  private readonly subscriptions = new Set<{ listener: (event: LifecycleEvent) => void }>();

  private readonly definitions: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;

  constructor(definitions: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.definitions = definitions;
    this.options = options;
  }

  validate(): void {
    buildGraph(this.definitions, this.options);
  }

  topologicalOrder(): string[] {
    return buildGraph(this.definitions, this.options).order;
  }

  subscribe(listener: (event: LifecycleEvent) => void): () => void {
    const subscription = { listener };
    this.subscriptions.add(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  async run(options: RunOptions = {}): Promise<ExecutionSummary> {
    const graph = buildGraph(this.definitions, this.options);
    const signals = new Set([this.options.signal, options.signal]);
    const controller = new AbortController();
    const signal = controller.signal;
    const results = new Map<string, TaskOutcome>();
    const completionOrder: string[] = [];
    const pending = new Set(graph.order);
    const remaining = new Map<string, number>();
    const ready = new ReadyQueue();
    let active = 0;
    let succeeded = 0;
    let pumping = false;

    for (const task of graph.tasks.values()) {
      remaining.set(task.id, task.dependencies.length);
      if (task.dependencies.length === 0) {
        ready.add(task.id);
      }
    }

    const emit = (event: LifecycleEvent): void => {
      for (const subscription of [...this.subscriptions]) {
        try {
          subscription.listener(event);
        } catch {
          // An observer must not interrupt task settlement or other observers.
        }
      }
    };

    function record(outcome: TaskOutcome): void {
      results.set(outcome.taskId, outcome);
      if (outcome.status === 'succeeded' || outcome.status === 'failed') {
        completionOrder.push(outcome.taskId);
      }
      if (outcome.status === 'succeeded') {
        succeeded++;
      }

      emit({
        type: 'completion', taskId: outcome.taskId, status: outcome.status, attempts: outcome.attempts,
      });
    }

    return new Promise((resolve) => {
      const cleanups: (() => void)[] = [];

      function pump(): void {
        if (pumping) {
          return;
        }

        pumping = true;
        while (!signal.aborted && active < graph.concurrency && ready.size > 0) {
          const id = ready.take();
          if (pending.delete(id)) {
            active++;
            void execute(graph.tasks.get(id)!);
          }
        }

        if (signal.aborted) {
          for (const id of pending) {
            pending.delete(id);
            record({ taskId: id, status: 'cancelled', attempts: 0 });
          }
        }

        pumping = false;
        if (active === 0 && pending.size === 0) {
          for (const cleanup of cleanups) {
            cleanup();
          }

          resolve({ success: succeeded === graph.tasks.size, results, completionOrder });
        }
      }

      function finish(task: Task, outcome: TaskOutcome): void {
        record(outcome);

        if (outcome.status === 'succeeded') {
          for (const dependent of task.dependents) {
            const count = remaining.get(dependent)! - 1;
            remaining.set(dependent, count);
            if (count === 0 && pending.has(dependent)) {
              ready.add(dependent);
            }
          }
        } else if (outcome.status === 'failed') {
          if (graph.failureMode === 'fail-fast') {
            controller.abort(outcome.error);
          } else {
            const descendants = [...task.dependents];
            while (!signal.aborted && descendants.length > 0) {
              const id = descendants.pop()!;
              if (!pending.delete(id)) {
                continue;
              }

              record({ taskId: id, status: 'skipped', attempts: 0 });
              for (const dependent of graph.tasks.get(id)!.dependents) {
                descendants.push(dependent);
              }
            }
          }
        }

        active--;
        pump();
      }

      async function execute(task: Task): Promise<void> {
        const dependencyOutputs: Record<string, unknown> = Object.create(null);
        for (const id of task.dependencies) {
          const outcome = results.get(id)!;
          if (outcome.status === 'succeeded') {
            dependencyOutputs[id] = outcome.output;
          }
        }

        Object.freeze(dependencyOutputs);
        const { invoke } = task;
        let attempt = 0;
        while (!signal.aborted) {
          attempt++;
          emit({ type: 'start', taskId: task.id, attempt });

          let output: unknown;
          try {
            output = invoke({ taskId: task.id, attempt, signal, dependencyOutputs });
            if (output instanceof Promise) {
              output = await output;
            } else if ((typeof output === 'object' && output !== null) || typeof output === 'function') {
              const then: unknown = Reflect.get(output, 'then');
              if (typeof then === 'function') {
                output = await { then: then.bind(output) };
              }
            }
          } catch (error) {
            if (signal.aborted) {
              break;
            }
            if (attempt > task.maxRetries) {
              finish(task, { taskId: task.id, status: 'failed', attempts: attempt, error });
              return;
            }

            emit({ type: 'retry', taskId: task.id, attempt, error });
            await waitForRetry(task.delayMs, signal);
            continue;
          }

          finish(task, { taskId: task.id, status: 'succeeded', attempts: attempt, output });
          return;
        }

        finish(task, { taskId: task.id, status: 'cancelled', attempts: attempt });
      }

      for (const external of signals) {
        if (external === undefined) {
          continue;
        }
        if (external.aborted) {
          controller.abort(external.reason);
          break;
        }

        const abort = (): void => {
          controller.abort(external.reason);
          pump();
        };

        external.addEventListener('abort', abort, { once: true });
        cleanups.push(() => external.removeEventListener('abort', abort));
      }

      pump();
    });
  }
}
