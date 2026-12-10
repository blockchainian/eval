import { invoke } from './attempts.ts';
import type { Graph } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import type { LifecycleListener, RunSummary, TaskResult } from './types.ts';

export function execute(graph: Graph, externalSignals: readonly AbortSignal[], notify: LifecycleListener): Promise<RunSummary> {
  const controller = new AbortController();
  const signal = AbortSignal.any([...externalSignals, controller.signal]);
  const pending = new Set(graph.order);
  const ready = new ReadyQueue();
  const remaining = new Map<string, number>();
  const results = new Map<string, TaskResult>();
  const completionOrder: string[] = [];
  let active = 0;
  let dispatching = false;
  let success = true;

  for (const task of graph.tasks.values()) {
    remaining.set(task.id, task.dependencies.length);
    if (task.dependencies.length === 0) {
      ready.push(task.id);
    }
  }

  return new Promise((resolve) => {
    function record(result: TaskResult): void {
      results.set(result.taskId, result);
      success = success && result.status === 'succeeded';
      if (result.status === 'succeeded' || result.status === 'failed') {
        completionOrder.push(result.taskId);
      }

      notify({ type: 'completion', taskId: result.taskId, status: result.status, attempts: result.attempts });
    }

    function skipDependents(taskId: string): void {
      const skipped = [taskId];
      for (const id of skipped) {
        for (const dependent of graph.tasks.get(id)!.dependents) {
          if (pending.delete(dependent)) {
            skipped.push(dependent);
            record({ taskId: dependent, status: 'skipped', attempts: 0 });
          }
        }
      }
    }

    function settle(result: TaskResult): void {
      active--;
      record(result);

      if (result.status === 'succeeded') {
        for (const dependent of graph.tasks.get(result.taskId)!.dependents) {
          const count = remaining.get(dependent)! - 1;
          remaining.set(dependent, count);
          if (count === 0) {
            ready.push(dependent);
          }
        }
      } else if (result.status === 'failed') {
        if (graph.failureMode === 'fail-fast') {
          controller.abort(result.error);
        } else {
          skipDependents(result.taskId);
        }
      }

      dispatch();
    }

    function dispatch(): void {
      if (dispatching) {
        return;
      }

      dispatching = true;
      while (!signal.aborted && active < graph.concurrency) {
        const id = ready.pop();
        if (id === undefined) {
          break;
        }

        const task = graph.tasks.get(id)!;
        const outputs: Record<string, unknown> = Object.create(null);
        for (const dependency of task.dependencies) {
          const result = results.get(dependency)!;
          if (result.status === 'succeeded') {
            outputs[dependency] = result.output;
          }
        }

        pending.delete(id);
        active++;
        void invoke(task, signal, Object.freeze(outputs), notify, settle);
      }

      if (signal.aborted) {
        for (const id of pending) {
          pending.delete(id);
          record({ taskId: id, status: 'cancelled', attempts: 0 });
        }
      }

      dispatching = false;
      if (results.size === graph.tasks.size) {
        signal.removeEventListener('abort', onAbort);
        resolve({ success, results, completionOrder });
      }
    }

    function onAbort(): void {
      // Let the current transition finish before settling pending tasks.
      queueMicrotask(dispatch);
    }

    signal.addEventListener('abort', onAbort, { once: true });
    dispatch();
  });
}
