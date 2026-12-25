import { DependencyQueue, type Graph } from './graph.ts';
import { DependencyOutputs } from './outputs.ts';
import { waitForRetry } from './retry.ts';
import type { RunSummary, SchedulerOptions, Task, TaskEvent, TaskOutcome, TaskResult } from './types.ts';

export function runGraph(
  graph: Graph,
  options: SchedulerOptions,
  runSignal: AbortSignal | undefined,
  emit: (event: TaskEvent) => void,
): Promise<RunSummary> {
  const failure = new AbortController();
  const sources = [failure.signal];
  if (options.signal) {
    sources.push(options.signal);
  }
  if (runSignal) {
    sources.push(runSignal);
  }
  const signal = AbortSignal.any(sources);
  const concurrency = options.concurrency ?? Infinity;
  const queue = new DependencyQueue(graph);
  const pending = queue.remaining;

  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let success = true;
  let active = 0;
  let dispatching = false;
  let resolveRun!: (summary: RunSummary) => void;
  const completion = new Promise<RunSummary>(resolve => {
    resolveRun = resolve;
  });

  function record(taskId: string, attempts: number, outcome: TaskOutcome) {
    results.set(taskId, { taskId, attempts, ...outcome });
    if (outcome.status !== 'succeeded') {
      success = false;
    }
    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      order.push(taskId);
    }
    emit({ type: 'task:complete', taskId, attempts, status: outcome.status });
  }

  function skipDependents(failedId: string) {
    const blocked = [failedId];
    for (const parent of blocked) {
      for (const child of graph.dependents.get(parent) ?? []) {
        if (signal.aborted) {
          return;
        }
        if (pending.delete(child)) {
          blocked.push(child);
          record(child, 0, { status: 'skipped' });
        }
      }
    }
  }

  function finish(taskId: string, attempts: number, outcome: TaskOutcome) {
    record(taskId, attempts, outcome);
    if (!signal.aborted && outcome.status === 'failed') {
      if (options.failureMode === 'continue-on-error') {
        skipDependents(taskId);
      } else {
        failure.abort();
      }
    } else if (!signal.aborted && outcome.status === 'succeeded') {
      queue.releaseDependents(taskId);
    }

    active--;
    dispatch();
  }

  async function execute(task: Task) {
    const { id: taskId, run } = task;
    const outputs = new DependencyOutputs(task.deps ?? [], results);
    let attempts = 0;
    while (!signal.aborted) {
      emit({ type: 'task:start', taskId, attempt: attempts + 1 });
      if (signal.aborted) {
        break;
      }

      attempts++;
      let output: unknown;
      try {
        const result = run({ taskId, attempt: attempts, outputs, signal });
        output = result != null && typeof (result as PromiseLike<unknown>).then === 'function'
          ? await result
          : result;
      } catch (error) {
        if (signal.aborted) {
          break;
        }
        if (attempts > (task.retry?.maxRetries ?? 0)) {
          finish(taskId, attempts, { status: 'failed', error });
          return;
        }
        emit({ type: 'task:retry', taskId, attempt: attempts, error });
        await waitForRetry(task.retry?.delayMs ?? 0, signal);
        continue;
      }

      finish(taskId, attempts, { status: 'succeeded', output });
      return;
    }
    finish(taskId, attempts, { status: 'cancelled' });
  }

  // Synchronous completions and abort callbacks can re-enter dispatch.
  // The outer loop drains newly ready work without recursive calls.
  function dispatch() {
    if (dispatching) {
      return;
    }
    dispatching = true;
    while (!signal.aborted && active < concurrency) {
      const taskId = queue.take();
      if (taskId === undefined) {
        break;
      }
      active++;
      void execute(graph.tasks.get(taskId)!);
    }
    if (signal.aborted) {
      for (const taskId of pending.keys()) {
        pending.delete(taskId);
        record(taskId, 0, { status: 'cancelled' });
      }
    }
    dispatching = false;

    if (active === 0 && pending.size === 0) {
      signal.removeEventListener('abort', dispatch);
      resolveRun({ success, results, order });
    }
  }

  signal.addEventListener('abort', dispatch, { once: true });
  dispatch();
  return completion;
}
