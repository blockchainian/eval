import { prepareGraph } from './graph.ts';
import type { GraphTask } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import { waitForRetry } from './retry-delay.ts';
import type { RunOptions, RunSummary, SchedulerEvent, SchedulerOptions, TaskDefinition, TaskOutcome } from './types.ts';

type Listener = (event: SchedulerEvent) => void;

export class TaskScheduler {
  private readonly definitions: readonly TaskDefinition[];
  private readonly options: SchedulerOptions;
  private readonly listeners = new Set<Listener>();

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.definitions = tasks;
    this.options = options;
  }

  /** Observe events across runs. Observer exceptions do not affect scheduling. */
  subscribe(listener: Listener): () => void {
    const subscription: Listener = (event) => listener(event);
    this.listeners.add(subscription);
    return () => { this.listeners.delete(subscription); };
  }

  async run(options: RunOptions = {}): Promise<RunSummary> {
    const graph = prepareGraph(this.definitions, this.options);
    const controller = new AbortController();
    const signals = [controller.signal];
    for (const signal of [this.options.signal, options.signal]) {
      if (signal !== undefined) {
        signals.push(signal);
      }
    }
    const signal = AbortSignal.any(signals);

    return executeGraph(graph, signal, (error) => controller.abort(error), (event) => {
      Object.freeze(event);
      for (const listener of [...this.listeners]) {
        if (this.listeners.has(listener)) {
          try {
            listener(event);
          } catch {
            // Observers cannot change task outcomes or interrupt other observers.
          }
        }
      }
    });
  }
}

async function executeGraph(
  { tasks, concurrency, failureMode }: ReturnType<typeof prepareGraph>,
  signal: AbortSignal,
  abort: (error: unknown) => void,
  emit: Listener,
): Promise<RunSummary> {
  const pending = new Map<string, number>();
  const ready = new ReadyQueue();
  const results = new Map<string, TaskOutcome>();
  const completionOrder: string[] = [];
  let active = 0;
  let dispatching = false;

  for (const { id, dependencies } of tasks.values()) {
    pending.set(id, dependencies.length);
    if (dependencies.length === 0) {
      ready.add(id);
    }
  }

  await new Promise<void>((resolve) => {
    function cancelPending() {
      for (const taskId of pending.keys()) {
        pending.delete(taskId);
        settle({ taskId, status: 'cancelled', attempts: 0 });
      }
    }

    function settle(outcome: TaskOutcome) {
      const { taskId, status, attempts } = outcome;
      results.set(taskId, outcome);
      if (status === 'succeeded' || status === 'failed') {
        completionOrder.push(taskId);
      }
      emit({ type: 'completion', taskId, status, attempts });
      if (results.size === tasks.size) {
        signal.removeEventListener('abort', cancelPending);
        resolve();
      }
    }

    function skipDependents(task: GraphTask) {
      const stack = [...task.dependents];
      while (stack.length > 0) {
        const taskId = stack.pop()!;
        if (pending.delete(taskId)) {
          settle({ taskId, status: 'skipped', attempts: 0 });
          for (const dependent of tasks.get(taskId)!.dependents) {
            stack.push(dependent);
          }
        }
      }
    }

    function finishTask(task: GraphTask, outcome: TaskOutcome) {
      active--;
      settle(outcome);

      if (outcome.status === 'failed') {
        if (failureMode === 'fail-fast') {
          abort(outcome.error);
        } else {
          skipDependents(task);
        }
      } else if (outcome.status === 'succeeded') {
        for (const id of task.dependents) {
          const count = pending.get(id);
          if (count !== undefined) {
            pending.set(id, count - 1);
            if (count === 1) {
              ready.add(id);
            }
          }
        }
      }

      dispatch();
    }

    async function executeTask(task: GraphTask) {
      const { id: taskId, dependencies, maxRetries, delayMs, run } = task;
      const outputs: Record<string, unknown> = Object.create(null);
      for (const id of dependencies) {
        const result = results.get(id) as TaskOutcome & { status: 'succeeded' };
        outputs[id] = result.output;
      }
      const dependencyOutputs = Object.freeze(outputs);

      let attempts = 0;
      while (!signal.aborted) {
        attempts++;
        emit({ type: 'start', taskId, attempt: attempts });

        let output: unknown;
        try {
          output = run({ taskId, attempt: attempts, signal, dependencyOutputs });
          const promise = adoptThenable(output);
          if (promise !== undefined) {
            output = await promise;
          }
        } catch (error) {
          if (signal.aborted) {
            break;
          }
          if (attempts > maxRetries) {
            finishTask(task, { taskId, status: 'failed', attempts, error });
            return;
          }
          emit({ type: 'retry', taskId, attempt: attempts, error });
          await waitForRetry(delayMs, signal);
          continue;
        }

        finishTask(task, { taskId, status: 'succeeded', attempts, output });
        return;
      }

      finishTask(task, { taskId, status: 'cancelled', attempts });
    }

    function dispatch() {
      if (dispatching) {
        return;
      }
      dispatching = true;
      while (!signal.aborted && active < concurrency) {
        const taskId = ready.take();
        if (taskId === undefined) {
          break;
        }
        if (pending.delete(taskId)) {
          active++;
          void executeTask(tasks.get(taskId)!);
        }
      }
      dispatching = false;
    }

    if (tasks.size === 0) {
      resolve();
    } else if (signal.aborted) {
      cancelPending();
    } else {
      signal.addEventListener('abort', cancelPending, { once: true });
      dispatch();
    }
  });

  const success = [...results.values()].every((result) => result.status === 'succeeded');
  return { success, results, completionOrder };
}

function adoptThenable(value: unknown): PromiseLike<unknown> | undefined {
  if (value instanceof Promise) {
    return value;
  }
  const then = (value as { then?: unknown } | null | undefined)?.then;
  if (typeof then === 'function') {
    return Promise.resolve({ then: then.bind(value) });
  }
  return undefined;
}
