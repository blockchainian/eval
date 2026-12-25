import { createGraph } from './graph.ts';
import { waitForRetry } from './retry.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

export function runTasks(
  tasks: ReadonlyMap<string, TaskDefinition>,
  concurrency: number,
  failureMode: FailureMode,
  externalSignals: AbortSignal[],
  emit: (event: RunEvent) => void,
): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, ...externalSignals]);
  const { ready, dependents, releaseDependents } = createGraph([...tasks.values()]);
  const pending = new Set(tasks.keys());
  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let active = 0;
  let dispatchScheduled = false;
  let successCount = 0;

  function record(result: TaskResult): void {
    const { id, status, attempts } = result;
    results.set(id, result);
    if (status === 'succeeded' || status === 'failed') {
      order.push(id);
    }
    emit({ type: 'task:complete', taskId: id, status, attempts });
  }

  function cancelPending(): void {
    for (const id of pending) {
      pending.delete(id);
      record({ id, status: 'cancelled', attempts: 0 });
    }
    requestDispatch();
  }

  function skipDependents(failedId: string): void {
    const queue = [failedId];
    for (const parent of queue) {
      for (const id of dependents.get(parent) ?? []) {
        if (!pending.delete(id)) {
          continue;
        }
        record({ id, status: 'skipped', attempts: 0 });
        queue.push(id);
      }
    }
  }

  function complete(result: TaskResult): void {
    active--;
    if (result.status === 'succeeded') {
      successCount++;
      releaseDependents(result.id);
    }

    record(result);
    if (result.status === 'failed') {
      if (failureMode === 'fail-fast') {
        controller.abort();
      } else {
        skipDependents(result.id);
      }
    }
    requestDispatch();
  }

  async function execute(task: TaskDefinition): Promise<void> {
    const { id, retry } = task;
    let attempts = 0;
    while (!signal.aborted) {
      const inputs = new Map<string, unknown>();
      for (const dependency of task.deps ?? []) {
        inputs.set(dependency, results.get(dependency)!.value);
      }

      emit({ type: 'task:start', taskId: id, attempt: attempts + 1 });
      if (signal.aborted) {
        break;
      }
      attempts++;
      let value: unknown;
      try {
        const output = task.run({ taskId: id, attempt: attempts, signal, results: inputs });
        // Keep synchronous returns in order with synchronous throws.
        value = typeof (output as PromiseLike<unknown> | null)?.then === 'function'
          ? await output
          : output;
      } catch (error) {
        if (signal.aborted) {
          break;
        }
        if (!retry || attempts > retry.maxRetries) {
          complete({ id, status: 'failed', attempts, error });
          return;
        }
        emit({ type: 'task:retry', taskId: id, attempt: attempts, error });
        await waitForRetry(retry.delayMs ?? 0, signal);
        continue;
      }

      complete({ id, status: 'succeeded', attempts, value });
      return;
    }
    complete({ id, status: 'cancelled', attempts });
  }

  // Batch slot releases from promise reactions without recursively dispatching sync tasks.
  function requestDispatch(): void {
    if (!dispatchScheduled) {
      dispatchScheduled = true;
      queueMicrotask(dispatch);
    }
  }

  let resolveRun: (summary: RunSummary) => void;
  const summary = new Promise<RunSummary>(resolve => {
    resolveRun = resolve;
  });

  function dispatch(): void {
    dispatchScheduled = true;
    while (!signal.aborted && active < concurrency) {
      const id = ready.pop();
      if (id === undefined) {
        break;
      }
      pending.delete(id);
      active++;
      void execute(tasks.get(id)!);
    }
    dispatchScheduled = false;

    if (results.size === tasks.size) {
      signal.removeEventListener('abort', cancelPending);
      resolveRun({ succeeded: successCount === tasks.size, results, order });
    }
  }

  if (signal.aborted) {
    cancelPending();
  } else {
    signal.addEventListener('abort', cancelPending, { once: true });
    dispatch();
  }
  return summary;
}
