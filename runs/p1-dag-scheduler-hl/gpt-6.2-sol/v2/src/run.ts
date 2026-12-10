import type { Graph, Task } from "./graph.ts";
import { ReadyTasks } from "./ready.ts";
import { waitForRetry } from "./retry.ts";
import type { ExecutionSummary, LifecycleListener, TaskResult } from "./types.ts";

export class Execution {
  private readonly graph: Graph;
  private readonly notify: LifecycleListener;
  private readonly controller = new AbortController();
  private readonly signal: AbortSignal;
  private readonly pending: Set<string>;
  private readonly blocked = new Map<string, number>();
  private readonly ready = new ReadyTasks();
  private readonly results = new Map<string, TaskResult>();
  private readonly completionOrder: string[] = [];
  private readonly summary = Promise.withResolvers<ExecutionSummary>();
  private active = 0;
  private succeeded = 0;
  private dispatching = false;

  constructor(
    graph: Graph,
    notify: LifecycleListener,
    signals: readonly (AbortSignal | undefined)[],
  ) {
    this.graph = graph;
    this.notify = notify;
    this.signal = AbortSignal.any([this.controller.signal, ...signals.filter(signal => signal !== undefined)]);
    this.pending = new Set(graph.order);

    for (const [id, task] of graph.tasks) {
      if (task.dependencies.length === 0) {
        this.ready.add(id);
      } else {
        this.blocked.set(id, task.dependencies.length);
      }
    }
  }

  async run(): Promise<ExecutionSummary> {
    const cancel = (): void => {
      for (const taskId of this.pending) {
        this.pending.delete(taskId);
        this.record({ taskId, status: "cancelled", attempts: 0 });
      }

      this.dispatch();
    };

    if (this.signal.aborted) {
      cancel();
    } else {
      this.signal.addEventListener("abort", cancel, { once: true });
      this.dispatch();
    }

    try {
      return await this.summary.promise;
    } finally {
      this.signal.removeEventListener("abort", cancel);
    }
  }

  private dispatch(): void {
    if (this.dispatching) {
      return;
    }

    this.dispatching = true;
    while (!this.signal.aborted && this.active < this.graph.concurrency && this.ready.size > 0) {
      const taskId = this.ready.take()!;
      if (this.pending.delete(taskId)) {
        this.active++;
        void this.execute(taskId, this.graph.tasks.get(taskId)!);
      }
    }

    this.dispatching = false;
    if (this.results.size === this.graph.tasks.size) {
      this.summary.resolve({
        success: this.succeeded === this.graph.tasks.size,
        results: this.results,
        completionOrder: this.completionOrder,
      });
    }
  }

  private async execute(taskId: string, task: Task): Promise<void> {
    const outputs = new Map<string, unknown>();
    for (const dependency of task.dependencies) {
      const result = this.results.get(dependency)!;
      if (result.status === "succeeded") {
        outputs.set(dependency, result.output);
      }
    }

    const dependencyOutputs = readOutputs(outputs);
    for (let attempt = 1; ; attempt++) {
      this.notify({ type: "start", taskId, attempt });
      let output: unknown;
      try {
        const run = task.run;
        const value = run({ taskId, attempt, signal: this.signal, dependencyOutputs });
        output = isThenable(value) ? await value : value;
      } catch (error) {
        if (this.signal.aborted) {
          this.finish({ taskId, status: "cancelled", attempts: attempt });
          return;
        }

        if (attempt > task.maxRetries) {
          this.finish({ taskId, status: "failed", attempts: attempt, error });
          return;
        }

        this.notify({ type: "retry", taskId, attempt, error });
        await waitForRetry(task.delayMs, this.signal);

        if (this.signal.aborted) {
          this.finish({ taskId, status: "cancelled", attempts: attempt });
          return;
        }

        continue;
      }

      this.finish({ taskId, status: "succeeded", attempts: attempt, output });
      return;
    }
  }

  private finish(result: TaskResult): void {
    this.active--;
    this.record(result);

    const dependents = this.graph.tasks.get(result.taskId)!.dependents;
    if (result.status === "failed") {
      if (this.graph.failureMode === "fail-fast") {
        this.controller.abort(result.error);
      } else {
        this.skip(dependents);
      }
    } else if (result.status === "succeeded" && !this.signal.aborted) {
      for (const dependent of dependents) {
        const remaining = this.blocked.get(dependent)! - 1;
        this.blocked.set(dependent, remaining);

        if (remaining === 0 && this.pending.has(dependent)) {
          this.ready.add(dependent);
        }
      }
    }

    this.dispatch();
  }

  private skip(dependents: readonly string[]): void {
    const queue = [...dependents];

    for (let index = 0; index < queue.length; index++) {
      const taskId = queue[index]!;
      if (this.pending.delete(taskId)) {
        this.record({ taskId, status: "skipped", attempts: 0 });

        for (const dependent of this.graph.tasks.get(taskId)!.dependents) {
          queue.push(dependent);
        }
      }
    }
  }

  private record(result: TaskResult): void {
    this.results.set(result.taskId, result);

    if (result.status === "succeeded") {
      this.succeeded++;
      this.completionOrder.push(result.taskId);
    } else if (result.status === "failed") {
      this.completionOrder.push(result.taskId);
    }

    const { taskId, status, attempts } = result;
    this.notify({ type: "completion", taskId, status, attempts });
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return value !== null && (typeof value === "object" || typeof value === "function") &&
    typeof (value as Partial<PromiseLike<unknown>>).then === "function";
}

function readOutputs(outputs: Map<string, unknown>): ReadonlyMap<string, unknown> {
  const view: ReadonlyMap<string, unknown> = {
    size: outputs.size,
    get: outputs.get.bind(outputs),
    has: outputs.has.bind(outputs),
    keys: outputs.keys.bind(outputs),
    values: outputs.values.bind(outputs),
    entries: outputs.entries.bind(outputs),
    [Symbol.iterator]: outputs[Symbol.iterator].bind(outputs),
    forEach(callback, thisArg) {
      for (const [id, output] of outputs) {
        callback.call(thisArg, output, id, view);
      }
    },
  };

  return Object.freeze(view);
}
