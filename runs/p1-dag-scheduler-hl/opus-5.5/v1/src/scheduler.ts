import { compileGraph } from './graph.ts';
import type {
  CompiledGraph,
  CompiledTask,
  RunOptions,
  RunResult,
  SchedulerConfig,
  SchedulerEvent,
  SchedulerListener,
  TaskResult,
} from './types.ts';

type TaskState = 'pending' | 'running' | 'settled';

type Emit = (event: SchedulerEvent) => void;

/** Binary min-heap of task IDs ordered by default JS string comparison. */
class IdHeap {
  readonly #items: string[] = [];

  get size(): number {
    return this.#items.length;
  }

  push(id: string): void {
    const items = this.#items;
    items.push(id);

    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent]! <= id) {
        break;
      }
      items[index] = items[parent]!;
      index = parent;
    }
    items[index] = id;
  }

  pop(): string | undefined {
    const items = this.#items;
    const top = items[0];
    const last = items.pop();
    if (items.length === 0 || last === undefined) {
      return top;
    }

    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      if (left >= items.length) {
        break;
      }
      const right = left + 1;
      const child = right < items.length && items[right]! < items[left]! ? right : left;
      if (last <= items[child]!) {
        break;
      }
      items[index] = items[child]!;
      index = child;
    }
    items[index] = last;

    return top;
  }
}

/** One run of a compiled graph. Created per `DagScheduler.run` call and used once. */
class Execution {
  readonly #graph: CompiledGraph;
  readonly #externalSignals: readonly AbortSignal[];
  readonly #emit: Emit;
  readonly #controller = new AbortController();
  readonly #states = new Map<string, TaskState>();
  readonly #remainingDependencies = new Map<string, number>();
  readonly #results = new Map<string, TaskResult>();
  readonly #completionOrder: string[] = [];
  readonly #ready = new IdHeap();
  #active = 0;
  #finished = false;
  #resolve: (result: RunResult) => void = () => {};

  constructor(graph: CompiledGraph, externalSignals: readonly AbortSignal[], emit: Emit) {
    this.#graph = graph;
    this.#externalSignals = externalSignals;
    this.#emit = emit;
  }

  execute(): Promise<RunResult> {
    const promise = new Promise<RunResult>((resolve) => {
      this.#resolve = resolve;
    });

    for (const task of this.#graph.tasks.values()) {
      this.#states.set(task.id, 'pending');
      this.#remainingDependencies.set(task.id, task.dependencies.length);
      if (task.dependencies.length === 0) {
        this.#ready.push(task.id);
      }
    }

    this.#controller.signal.addEventListener('abort', this.#cancelUnstarted);
    for (const signal of this.#externalSignals) {
      signal.addEventListener('abort', this.#forwardAbort);
    }

    const aborted = this.#externalSignals.find((signal) => signal.aborted);
    if (aborted) {
      this.#controller.abort(aborted.reason);
    } else {
      this.#dispatch();
    }

    this.#finishIfDone();
    return promise;
  }

  readonly #forwardAbort = (event: Event): void => {
    this.#controller.abort((event.target as AbortSignal).reason);
  };

  readonly #cancelUnstarted = (): void => {
    for (const id of this.#graph.order) {
      if (this.#states.get(id) === 'pending') {
        this.#settle({ id, status: 'cancelled', attempts: 0 });
      }
    }

    this.#finishIfDone();
  };

  #dispatch(): void {
    const signal = this.#controller.signal;
    while (!signal.aborted && this.#active < this.#graph.concurrency) {
      const id = this.#ready.pop();
      if (id === undefined) {
        break;
      }

      this.#active += 1;
      this.#states.set(id, 'running');
      void this.#runTask(this.#graph.tasks.get(id)!);
    }
  }

  async #runTask(task: CompiledTask): Promise<void> {
    const signal = this.#controller.signal;

    for (let attempt = 1; ; attempt += 1) {
      this.#emit({ type: 'taskStart', taskId: task.id, attempt });

      const context = {
        taskId: task.id,
        attempt,
        signal,
        dependencyOutputs: this.#collectDependencyOutputs(task),
      };

      try {
        const output = await new Promise((resolve) => {
          resolve(task.run(context));
        });
        this.#complete(task, { id: task.id, status: 'succeeded', attempts: attempt, output });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.#complete(task, { id: task.id, status: 'cancelled', attempts: attempt });
          return;
        }

        if (attempt > task.maxRetries) {
          this.#complete(task, { id: task.id, status: 'failed', attempts: attempt, error });
          return;
        }

        this.#emit({ type: 'taskRetry', taskId: task.id, attempt, error });
      }

      if (task.delayMs > 0 && !signal.aborted) {
        await new Promise<void>((resolve) => {
          const finish = (): void => {
            clearTimeout(timer);
            signal.removeEventListener('abort', finish);
            resolve();
          };
          const timer = setTimeout(finish, task.delayMs);
          signal.addEventListener('abort', finish);
        });
      }

      if (signal.aborted) {
        this.#complete(task, { id: task.id, status: 'cancelled', attempts: attempt });
        return;
      }
    }
  }

  #collectDependencyOutputs(task: CompiledTask): Readonly<Record<string, unknown>> {
    const outputs: Record<string, unknown> = Object.create(null);
    for (const dependency of task.dependencies) {
      outputs[dependency] = this.#results.get(dependency)?.output;
    }

    return Object.freeze(outputs);
  }

  /** Settles a task that was running and applies the consequences of its outcome. */
  #complete(task: CompiledTask, result: TaskResult): void {
    this.#active -= 1;
    this.#settle(result);

    if (result.status === 'succeeded') {
      for (const dependent of task.dependents) {
        const remaining = this.#remainingDependencies.get(dependent)! - 1;
        this.#remainingDependencies.set(dependent, remaining);
        if (remaining === 0 && this.#states.get(dependent) === 'pending') {
          this.#ready.push(dependent);
        }
      }
    } else if (result.status === 'failed') {
      if (this.#graph.failureMode === 'fail-fast') {
        this.#controller.abort(result.error);
      } else {
        this.#skipDependents(task);
      }
    }

    this.#dispatch();
    this.#finishIfDone();
  }

  #skipDependents(task: CompiledTask): void {
    const downstream = new Set<string>();
    const stack = [...task.dependents];
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (!downstream.has(id)) {
        downstream.add(id);
        stack.push(...this.#graph.tasks.get(id)!.dependents);
      }
    }

    for (const id of this.#graph.order) {
      if (downstream.has(id) && this.#states.get(id) === 'pending') {
        this.#settle({ id, status: 'skipped', attempts: 0 });
      }
    }
  }

  #settle(result: TaskResult): void {
    this.#states.set(result.id, 'settled');
    this.#results.set(result.id, result);
    if (result.status === 'succeeded' || result.status === 'failed') {
      this.#completionOrder.push(result.id);
    }

    this.#emit({ type: 'taskComplete', taskId: result.id, status: result.status, attempts: result.attempts });
  }

  #finishIfDone(): void {
    if (this.#finished || this.#results.size < this.#graph.order.length) {
      return;
    }
    this.#finished = true;

    this.#controller.signal.removeEventListener('abort', this.#cancelUnstarted);
    for (const signal of this.#externalSignals) {
      signal.removeEventListener('abort', this.#forwardAbort);
    }

    const results = new Map<string, TaskResult>();
    let success = true;
    for (const id of this.#graph.order) {
      const result = this.#results.get(id)!;
      results.set(id, result);
      success &&= result.status === 'succeeded';
    }

    this.#resolve({ success, results, completionOrder: [...this.#completionOrder] });
  }
}

export class DagScheduler {
  readonly #config: SchedulerConfig;
  readonly #subscriptions = new Set<{ readonly listener: SchedulerListener }>();

  constructor(config: SchedulerConfig) {
    this.#config = config;
  }

  topologicalOrder(): string[] {
    return [...compileGraph(this.#config).order];
  }

  subscribe(listener: SchedulerListener): () => void {
    const subscription = { listener };
    this.#subscriptions.add(subscription);

    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  async run(options?: RunOptions): Promise<RunResult> {
    const graph = compileGraph(this.#config);

    const signals = new Set<AbortSignal>();
    for (const signal of [this.#config.signal, options?.signal]) {
      if (signal) {
        signals.add(signal);
      }
    }

    return new Execution(graph, [...signals], this.#emit).execute();
  }

  readonly #emit = (event: SchedulerEvent): void => {
    for (const { listener } of [...this.#subscriptions]) {
      try {
        listener(event);
      } catch {
        // A failing listener must not disturb scheduling or other listeners.
      }
    }
  };
}
