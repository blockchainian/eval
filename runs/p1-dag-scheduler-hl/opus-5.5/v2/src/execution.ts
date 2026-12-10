import type { Graph, GraphNode } from './graph.ts';
import type { FailureMode, RunResult, SchedulerEvent, TaskContext, TaskResult } from './types.ts';

export interface ExecutionConfig {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  /** External signals; aborting any of them cancels the run. */
  readonly signals: readonly AbortSignal[];
}

/** Executes one run of a validated graph. Never rejects. */
export function executeRun(
  graph: Graph,
  config: ExecutionConfig,
  emit: (event: SchedulerEvent) => void,
): Promise<RunResult> {
  return new Execution(graph, config, emit).start();
}

/** State of a single run: every task moves pending -> active -> settled, or pending -> settled. */
class Execution {
  readonly #graph: Graph;
  readonly #config: ExecutionConfig;
  readonly #emit: (event: SchedulerEvent) => void;
  readonly #controller = new AbortController();
  readonly #pending: Set<string>;
  readonly #unmetDependencies = new Map<string, number>();
  readonly #ready: string[] = [];
  readonly #outcomes = new Map<string, TaskResult>();
  readonly #completionOrder: string[] = [];
  #active = 0;
  #done = false;
  #resolve: (result: RunResult) => void = () => {};
  #unlinkSignals: () => void = () => {};

  constructor(graph: Graph, config: ExecutionConfig, emit: (event: SchedulerEvent) => void) {
    this.#graph = graph;
    this.#config = config;
    this.#emit = emit;
    this.#pending = new Set(graph.order);
  }

  start(): Promise<RunResult> {
    const result = new Promise<RunResult>((resolve) => {
      this.#resolve = resolve;
    });

    this.#controller.signal.addEventListener('abort', () => this.#cancelUnstarted(), { once: true });
    this.#linkSignals();

    if (!this.#controller.signal.aborted) {
      for (const node of this.#graph.nodes.values()) {
        this.#unmetDependencies.set(node.id, node.dependsOn.length);

        if (node.dependsOn.length === 0) {
          insertSorted(this.#ready, node.id);
        }
      }

      this.#dispatch();
    }

    this.#finishIfSettled();

    return result;
  }

  #linkSignals(): void {
    const linked: AbortSignal[] = [];
    const abort = (event: Event) => {
      this.#controller.abort((event.target as AbortSignal).reason);
    };

    for (const signal of this.#config.signals) {
      if (signal.aborted) {
        this.#controller.abort(signal.reason);
        break;
      }

      signal.addEventListener('abort', abort, { once: true });
      linked.push(signal);
    }

    this.#unlinkSignals = () => {
      for (const signal of linked) {
        signal.removeEventListener('abort', abort);
      }
    };
  }

  #dispatch(): void {
    while (!this.#controller.signal.aborted && this.#active < this.#config.concurrency && this.#ready.length > 0) {
      const id = this.#ready.shift() as string;
      this.#pending.delete(id);
      this.#active += 1;

      void this.#runTask(this.#node(id));
    }
  }

  async #runTask(node: GraphNode): Promise<void> {
    const signal = this.#controller.signal;
    const dependencyOutputs = Object.freeze(
      Object.fromEntries(node.dependsOn.map((id) => [id, this.#outcomes.get(id)?.output])),
    );

    for (let attempt = 1; ; attempt += 1) {
      this.#emit({ type: 'taskStart', taskId: node.id, attempt });

      try {
        const context: TaskContext = Object.freeze({ taskId: node.id, attempt, signal, dependencyOutputs });
        const output = await callTask(node, context);

        this.#finishTask({ taskId: node.id, status: 'succeeded', attempts: attempt, output });
        return;
      } catch (error) {
        if (signal.aborted) {
          this.#finishTask({ taskId: node.id, status: 'cancelled', attempts: attempt });
          return;
        }

        if (attempt > node.maxRetries) {
          this.#finishTask({ taskId: node.id, status: 'failed', attempts: attempt, error });
          return;
        }

        this.#emit({ type: 'taskRetry', taskId: node.id, attempt, error });

        if (!(await waitForRetry(node.delayMs, signal))) {
          this.#finishTask({ taskId: node.id, status: 'cancelled', attempts: attempt });
          return;
        }
      }
    }
  }

  /** Settles a task that was invoked, then reacts to its outcome. */
  #finishTask(result: TaskResult): void {
    this.#active -= 1;
    this.#record(result);

    if (result.status === 'succeeded') {
      this.#releaseDependents(result.taskId);
    } else if (result.status === 'failed') {
      if (this.#config.failureMode === 'fail-fast') {
        this.#controller.abort();
      } else {
        this.#skipDependents(result.taskId);
      }
    }

    this.#dispatch();
    this.#finishIfSettled();
  }

  #releaseDependents(id: string): void {
    for (const dependent of this.#node(id).dependents) {
      const unmet = (this.#unmetDependencies.get(dependent) ?? 0) - 1;
      this.#unmetDependencies.set(dependent, unmet);

      if (unmet === 0 && this.#pending.has(dependent)) {
        insertSorted(this.#ready, dependent);
      }
    }
  }

  #skipDependents(id: string): void {
    const doomed = new Set<string>();
    const queue = [id];

    for (let current = queue.pop(); current !== undefined; current = queue.pop()) {
      for (const dependent of this.#node(current).dependents) {
        if (!doomed.has(dependent) && this.#pending.has(dependent)) {
          doomed.add(dependent);
          queue.push(dependent);
        }
      }
    }

    this.#settleUnstarted('skipped', (taskId) => doomed.has(taskId));
  }

  #cancelUnstarted(): void {
    this.#settleUnstarted('cancelled', () => true);
    this.#finishIfSettled();
  }

  /** Settles matching unstarted tasks with 0 attempts, in topological order. */
  #settleUnstarted(status: 'skipped' | 'cancelled', matches: (taskId: string) => boolean): void {
    for (const taskId of this.#graph.order) {
      if (this.#pending.has(taskId) && matches(taskId)) {
        this.#pending.delete(taskId);
        removeSorted(this.#ready, taskId);
        this.#record({ taskId, status, attempts: 0 });
      }
    }
  }

  #record(result: TaskResult): void {
    this.#outcomes.set(result.taskId, result);

    if (result.status === 'succeeded' || result.status === 'failed') {
      this.#completionOrder.push(result.taskId);
    }

    this.#emit({ type: 'taskComplete', taskId: result.taskId, status: result.status, attempts: result.attempts });
  }

  #finishIfSettled(): void {
    if (this.#done || this.#outcomes.size < this.#graph.nodes.size) {
      return;
    }

    this.#done = true;
    this.#unlinkSignals();

    const results = new Map<string, TaskResult>();
    for (const id of this.#graph.nodes.keys()) {
      results.set(id, this.#outcomes.get(id) as TaskResult);
    }

    const success = [...results.values()].every((result) => result.status === 'succeeded');
    this.#resolve({ success, results, completionOrder: [...this.#completionOrder] });
  }

  #node(id: string): GraphNode {
    return this.#graph.nodes.get(id) as GraphNode;
  }
}

/** Invokes a task so that a synchronous throw becomes a rejection, always settling asynchronously. */
async function callTask(node: GraphNode, context: TaskContext): Promise<unknown> {
  return node.run(context);
}

/** Resolves true after `delayMs`, or false as soon as `signal` aborts. A zero delay uses no timer. */
function waitForRetry(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted || delayMs === 0) {
    return Promise.resolve(!signal.aborted);
  }

  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function insertSorted(items: string[], value: string): void {
  let low = 0;
  let high = items.length;

  while (low < high) {
    const middle = (low + high) >>> 1;

    if ((items[middle] as string) < value) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  items.splice(low, 0, value);
}

function removeSorted(items: string[], value: string): void {
  const index = items.indexOf(value);

  if (index !== -1) {
    items.splice(index, 1);
  }
}
