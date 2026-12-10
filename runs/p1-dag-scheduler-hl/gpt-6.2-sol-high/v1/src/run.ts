import { ReadyQueue } from './graph.ts';
import type { GraphTask, TaskGraph } from './graph.ts';
import type { LifecycleListener, RunResult, SucceededTask, TaskOutcome } from './types.ts';

export async function executeGraph(
  { tasks, concurrency, failureMode }: TaskGraph,
  signals: readonly AbortSignal[],
  notify: LifecycleListener,
): Promise<RunResult> {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, ...signals]);
  const ready = new ReadyQueue(tasks.values());
  const active = new Set<GraphTask>();
  const results = new Map<string, TaskOutcome>();
  const completionOrder: string[] = [];

  await new Promise<void>(resolve => {
    let dispatching = false;

    function complete(outcome: TaskOutcome): void {
      const { taskId, status, attempts } = outcome;
      results.set(taskId, outcome);
      if (status === 'succeeded' || status === 'failed') {
        completionOrder.push(taskId);
      }

      notify({ type: 'completion', taskId, status, attempts });
    }

    function cancelPending(): void {
      for (const task of tasks.values()) {
        if (!active.has(task) && !results.has(task.id)) {
          complete({ taskId: task.id, status: 'cancelled', attempts: 0 });
        }
      }

      dispatch();
    }

    function skipDependents(task: GraphTask): void {
      const pending = [...task.dependents];

      for (let index = 0; index < pending.length && !signal.aborted; index++) {
        const dependent = pending[index]!;
        if (results.has(dependent.id)) {
          continue;
        }

        complete({ taskId: dependent.id, status: 'skipped', attempts: 0 });
        for (const next of dependent.dependents) {
          pending.push(next);
        }
      }
    }

    function finish(task: GraphTask, outcome: TaskOutcome): void {
      active.delete(task);
      complete(outcome);

      if (!signal.aborted) {
        if (outcome.status === 'succeeded') {
          ready.satisfyDependents(task);
        } else if (outcome.status === 'failed' && failureMode === 'fail-fast') {
          controller.abort(outcome.error);
        } else if (outcome.status === 'failed') {
          skipDependents(task);
        }
      }

      dispatch();
    }

    async function execute(task: GraphTask): Promise<void> {
      const { id: taskId, run, maxRetries, delayMs } = task;
      const dependencyOutputs = Object.create(null) as Record<string, unknown>;
      for (const id of task.dependencies) {
        dependencyOutputs[id] = (results.get(id) as SucceededTask).output;
      }
      Object.freeze(dependencyOutputs);

      let attempts = 0;
      while (!signal.aborted) {
        attempts++;
        notify({ type: 'start', taskId, attempt: attempts });

        let output: unknown;
        try {
          output = run({ taskId, attempt: attempts, signal, dependencyOutputs });
          if (output instanceof Promise) {
            output = await output;
          } else if ((typeof output === 'object' && output !== null) || typeof output === 'function') {
            const { then } = output as { then?: unknown };
            if (typeof then === 'function') {
              output = await { then: then.bind(output) };
            }
          }
        } catch (error) {
          if (signal.aborted) {
            break;
          }
          if (attempts > maxRetries) {
            finish(task, { taskId, status: 'failed', attempts, error });
            return;
          }

          notify({ type: 'retry', taskId, attempt: attempts, error });
          await waitForRetry(delayMs, signal);
          continue;
        }

        finish(task, { taskId, status: 'succeeded', attempts, output });
        return;
      }

      finish(task, { taskId, status: 'cancelled', attempts });
    }

    function dispatch(): void {
      if (dispatching) {
        return;
      }

      dispatching = true;
      while (!signal.aborted && active.size < concurrency) {
        const task = ready.take();
        if (!task) {
          break;
        }

        active.add(task);
        void execute(task);
      }
      dispatching = false;

      if (results.size === tasks.size) {
        signal.removeEventListener('abort', cancelPending);
        resolve();
      }
    }

    if (signal.aborted) {
      cancelPending();
    } else {
      signal.addEventListener('abort', cancelPending, { once: true });
      dispatch();
    }
  });

  return {
    success: [...results.values()].every(task => task.status === 'succeeded'),
    results,
    completionOrder,
  };
}

async function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs === 0 || signal.aborted) {
    return;
  }

  const started = performance.now();
  await new Promise<void>(resolve => {
    let timer: ReturnType<typeof setTimeout>;

    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function schedule(): void {
      const remaining = delayMs - (performance.now() - started);
      if (remaining <= 0) {
        finish();
        return;
      }

      // Node clamps delays above this limit to 1 ms.
      timer = setTimeout(schedule, Math.min(Math.ceil(remaining), 2_147_483_647));
    }

    signal.addEventListener('abort', finish, { once: true });
    schedule();
  });
}
