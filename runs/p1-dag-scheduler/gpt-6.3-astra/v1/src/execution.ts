import { runTask } from './attempts.ts';
import { indexDependencies } from './dependencies.ts';
import type { FailureMode, RunEvent, RunSummary, TaskDefinition, TaskResult } from './types.ts';

export async function executeGraph(
  tasks: ReadonlyMap<string, TaskDefinition>,
  concurrency: number,
  failureMode: FailureMode,
  signals: AbortSignal[],
  emit: (event: RunEvent) => void,
): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([...signals, controller.signal]);
  const { ready, dependents, releaseDependents } = indexDependencies(tasks.values());
  const pending = new Set(tasks.keys());
  const results = new Map<string, TaskResult>();
  const order: string[] = [];
  let active = 0;

  function record(result: TaskResult) {
    const { id, status, attempts } = result;
    results.set(id, result);
    if (status === 'succeeded' || status === 'failed') {
      order.push(id);
    }

    emit({ type: 'task:complete', taskId: id, status, attempts });
  }

  function skipDependents(id: string) {
    const queue = [id];
    for (const parent of queue) {
      for (const child of dependents.get(parent)!) {
        if (pending.delete(child)) {
          queue.push(child);
          record({ id: child, status: 'skipped', attempts: 0 });
        }
      }
    }
  }

  function cancelPending() {
    for (const id of pending) {
      pending.delete(id);
      record({ id, status: 'cancelled', attempts: 0 });
    }
  }

  function settle(result: TaskResult) {
    active--;
    record(result);
    if (signal.aborted) {
      return;
    }

    if (result.status === 'failed') {
      if (failureMode === 'fail-fast') {
        controller.abort();
      } else {
        skipDependents(result.id);
      }
      return;
    }

    releaseDependents(result.id);
  }

  signal.addEventListener('abort', cancelPending);
  try {
    await new Promise<void>((resolve, reject) => {
      function dispatch() {
        while (!signal.aborted && active < concurrency && ready.size > 0) {
          const id = ready.pop()!;
          pending.delete(id);
          active++;
          runTask(tasks.get(id)!, results, signal, emit, settle).then(dispatch, reject);
        }

        if (results.size === tasks.size) {
          resolve();
        }
      }

      if (signal.aborted) {
        cancelPending();
      }
      dispatch();
    });
  } finally {
    signal.removeEventListener('abort', cancelPending);
  }

  const succeeded = [...results.values()].every(result => result.status === 'succeeded');
  return { succeeded, results, order };
}
