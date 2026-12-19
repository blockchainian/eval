import type { buildGraph } from './graph.ts';
import { ReadyQueue } from './ready-queue.ts';
import { waitForRetry } from './retry-delay.ts';
import type { RunSummary, TaskEvent, TaskOutcome } from './types.ts';

export async function executeGraph(
  { nodes, order, concurrency, failureMode }: ReturnType<typeof buildGraph>,
  externalSignals: readonly AbortSignal[],
  emit: (event: TaskEvent) => void,
): Promise<RunSummary> {
  const failure = new AbortController();
  const cancellation = AbortSignal.any([...externalSignals, failure.signal]);
  const signal = AbortSignal.any([cancellation]);
  const pending = new Set(order);
  const results = new Map<string, TaskOutcome>();
  const completionOrder: string[] = [];
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();
  let active = 0;
  let successes = 0;
  let wake: (() => void) | undefined;

  for (const [id, node] of nodes) {
    remaining.set(id, node.dependencies.length);
    if (node.dependencies.length === 0) {
      ready.push(id);
    }
  }

  function settle(outcome: TaskOutcome): void {
    const { taskId, status, attempts } = outcome;
    results.set(taskId, Object.freeze(outcome));
    if (status === 'succeeded' || status === 'failed') {
      completionOrder.push(taskId);
    }
    if (status === 'succeeded') {
      successes++;
    }
    emit({ type: 'completion', taskId, status, attempts });
  }

  function skipDependents(taskId: string): void {
    const blocked = [...nodes.get(taskId)!.dependents];
    while (blocked.length > 0 && !cancellation.aborted) {
      const id = blocked.pop()!;
      if (pending.delete(id)) {
        settle({ taskId: id, status: 'skipped', attempts: 0 });
        for (const dependent of nodes.get(id)!.dependents) {
          blocked.push(dependent);
        }
      }
    }
  }

  async function execute(taskId: string): Promise<void> {
    const node = nodes.get(taskId)!;
    const { run } = node;
    const dependencyOutputs: Record<string, unknown> = Object.create(null);
    for (const id of node.dependencies) {
      const result = results.get(id);
      if (result?.status === 'succeeded') {
        dependencyOutputs[id] = result.output;
      }
    }
    Object.freeze(dependencyOutputs);

    let attempts = 0;
    try {
      while (!cancellation.aborted) {
        const attempt = ++attempts;
        emit({ type: 'start', taskId, attempt });

        let output: unknown;
        try {
          output = run({ taskId, attempt, signal, dependencyOutputs });
          if (output instanceof Promise) {
            output = await output;
          } else if ((typeof output === 'object' && output !== null) || typeof output === 'function') {
            const then = (output as Partial<PromiseLike<unknown>>).then;
            if (typeof then === 'function') {
              output = await { then: then.bind(output) };
            }
          }
        } catch (error) {
          if (cancellation.aborted) {
            break;
          }
          if (attempt > node.maxRetries) {
            settle({ taskId, attempts, status: 'failed', error });
            if (failureMode === 'fail-fast') {
              failure.abort(error);
            } else {
              skipDependents(taskId);
            }
            return;
          }

          emit({ type: 'retry', taskId, attempt, error });
          await waitForRetry(node.delayMs, cancellation);
          continue;
        }

        settle({ taskId, attempts, status: 'succeeded', output });
        for (const id of node.dependents) {
          const count = remaining.get(id)! - 1;
          remaining.set(id, count);
          if (count === 0) {
            ready.push(id);
          }
        }
        return;
      }

      settle({ taskId, attempts, status: 'cancelled' });
    } finally {
      active--;
      wake?.();
    }
  }

  function onAbort(): void {
    wake?.();
  }

  cancellation.addEventListener('abort', onAbort);
  try {
    while (results.size < nodes.size) {
      if (cancellation.aborted) {
        for (const taskId of pending) {
          settle({ taskId, status: 'cancelled', attempts: 0 });
        }
        pending.clear();
      } else {
        while (active < concurrency && !cancellation.aborted) {
          const taskId = ready.pop();
          if (taskId === undefined) {
            break;
          }
          pending.delete(taskId);
          active++;
          void execute(taskId);
        }
        if (cancellation.aborted) {
          continue;
        }
      }

      if (results.size < nodes.size) {
        await new Promise<void>((resolve) => { wake = resolve; });
        wake = undefined;
      }
    }
  } finally {
    cancellation.removeEventListener('abort', onAbort);
  }

  return { success: successes === nodes.size, results, completionOrder };
}
