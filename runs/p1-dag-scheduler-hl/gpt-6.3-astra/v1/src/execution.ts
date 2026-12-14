import { invoke } from './attempts.ts';
import { releaseDependents, type Graph } from './graph.ts';
import { collectOutputs } from './outputs.ts';
import type { Listener, RunResult, SchedulerOptions, TaskResult } from './types.ts';

export async function execute(
  graph: Graph,
  { concurrency = Infinity, failureMode = 'fail-fast', signal: configured }: SchedulerOptions,
  local: AbortSignal | undefined,
  emit: Listener,
): Promise<RunResult> {
  const controller = new AbortController();
  const sources = [controller.signal, configured, local];
  const signal = AbortSignal.any(sources.filter((s): s is AbortSignal => s !== undefined));
  const pending = new Set(graph.tasks.keys());
  const results = new Map<string, TaskResult>();
  const completionOrder: string[] = [];
  let active = 0;
  let success = true;

  function record(result: TaskResult) {
    const { taskId, status, attempts } = result;
    results.set(taskId, result);
    if (status === 'succeeded' || status === 'failed') {
      completionOrder.push(taskId);
    }
    if (status !== 'succeeded') {
      success = false;
    }

    emit({ type: 'complete', taskId, status, attempts });
  }

  function cancelPending() {
    for (const taskId of pending) {
      pending.delete(taskId);
      record({ taskId, status: 'cancelled', attempts: 0 });
    }
  }

  function skipDependents(id: string) {
    const stack = [id];
    while (stack.length > 0) {
      for (const taskId of graph.dependents.get(stack.pop()!)!) {
        if (pending.delete(taskId)) {
          record({ taskId, status: 'skipped', attempts: 0 });
          stack.push(taskId);
        }
      }
    }
  }

  function settle(result: TaskResult) {
    active--;
    record(result);

    if (result.status === 'succeeded') {
      releaseDependents(graph, result.taskId);
    } else if (result.status === 'failed') {
      if (failureMode === 'fail-fast') {
        controller.abort(result.error);
      } else {
        skipDependents(result.taskId);
      }
    }
  }

  if (signal.aborted) {
    cancelPending();
  }

  signal.addEventListener('abort', cancelPending);
  try {
    await new Promise<void>((resolve, reject) => {
      function dispatch() {
        while (!signal.aborted && active < concurrency) {
          const id = graph.ready.pop();
          if (id === undefined) {
            break;
          }

          const task = graph.tasks.get(id)!;
          const outputs = collectOutputs(task.dependencies, results);
          pending.delete(id);
          active++;
          invoke(task, outputs, signal, emit, settle).then(dispatch, reject);
        }

        if (active === 0) {
          resolve();
        }
      }

      dispatch();
    });
  } finally {
    signal.removeEventListener('abort', cancelPending);
  }

  return { success, results, completionOrder };
}
