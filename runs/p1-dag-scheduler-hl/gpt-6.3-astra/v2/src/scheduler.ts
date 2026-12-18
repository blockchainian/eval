import { executeTask, type Listener } from './execute.ts';
import { buildGraph, DispatchQueue } from './graph.ts';
import type { RunOptions, RunSummary, SchedulerOptions, Task, TaskResult } from './types.ts';

export class Scheduler {
  readonly #tasks: readonly Task[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Set<Listener>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.#tasks = tasks;
    this.#options = options;
  }

  validate(): void {
    buildGraph(this.#tasks, this.#options);
  }

  topologicalOrder(): string[] {
    return buildGraph(this.#tasks, this.#options).order;
  }

  subscribe(listener: Listener): () => void {
    const subscription: Listener = event => listener(event);
    this.#listeners.add(subscription);
    return () => {
      this.#listeners.delete(subscription);
    };
  }

  async run(options: RunOptions = {}): Promise<RunSummary> {
    const graph = buildGraph(this.#tasks, this.#options);
    const controller = new AbortController();
    const signals = [controller.signal, this.#options.signal, options.signal];
    const signal = AbortSignal.any(signals.filter((s): s is AbortSignal => !!s));
    const emit: Listener = event => {
      for (const listener of [...this.#listeners]) {
        listener(event);
      }
    };

    return runGraph(graph, this.#options, controller, signal, emit);
  }
}

async function runGraph(
  { tasks, dependencies, dependents }: ReturnType<typeof buildGraph>,
  { concurrency = Infinity, failureMode = 'fail-fast' }: SchedulerOptions,
  controller: AbortController,
  signal: AbortSignal,
  emit: Listener,
): Promise<RunSummary> {
  const queue = new DispatchQueue(dependencies, dependents);
  const results = new Map<string, TaskResult>();
  const outputs = new Map<string, unknown>();
  const completionOrder: string[] = [];

  function record(result: TaskResult) {
    const { id, status, attempts } = result;
    results.set(id, result);
    emit({ type: 'complete', id, status, attempts });
  }

  function cancelPending() {
    for (const id of queue.pending.keys()) {
      queue.pending.delete(id);
      record({ id, status: 'cancelled', attempts: 0 });
    }
  }

  function skipDependents(failed: string) {
    const stack = [failed];
    while (stack.length) {
      for (const id of dependents.get(stack.pop()!)!) {
        if (queue.pending.delete(id)) {
          record({ id, status: 'skipped', attempts: 0 });
          stack.push(id);
        }
      }
    }
  }

  function finish(result: TaskResult) {
    const { id, status } = result;
    if (status === 'succeeded' || status === 'failed') {
      completionOrder.push(id);
    }
    record(result);

    if (status === 'succeeded') {
      outputs.set(id, result.output);
      queue.release(id);
    } else if (status === 'failed') {
      if (failureMode === 'fail-fast') {
        controller.abort(result.error);
      } else {
        skipDependents(id);
      }
    }
  }

  function start(id: string) {
    const inputs: Record<string, unknown> = Object.create(null);
    for (const dep of dependencies.get(id)!) {
      inputs[dep] = outputs.get(dep);
    }

    return executeTask(tasks.get(id)!, Object.freeze(inputs), signal, emit, finish);
  }

  if (signal.aborted) {
    cancelPending();
  } else {
    signal.addEventListener('abort', cancelPending);
    try {
      await dispatch(queue, concurrency, signal, start);
    } finally {
      signal.removeEventListener('abort', cancelPending);
    }
  }

  return { success: outputs.size === tasks.size, results, completionOrder };
}

function dispatch(
  queue: DispatchQueue,
  concurrency: number,
  signal: AbortSignal,
  start: (id: string) => Promise<void>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let active = 0;

    function fillSlots() {
      while (!signal.aborted && active < concurrency) {
        const id = queue.take();
        if (id === undefined) {
          break;
        }

        active++;
        start(id).then(() => {
          active--;
          fillSlots();
        }, reject);
      }

      if (active === 0) {
        resolve();
      }
    }

    fillSlots();
  });
}
