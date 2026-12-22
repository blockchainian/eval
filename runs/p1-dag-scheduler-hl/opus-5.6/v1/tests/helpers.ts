import type { ExecutionSummary, LifecycleEvent, TaskScheduler, TaskStatus } from '../src/index.ts';

export interface Deferred<Value> {
  readonly promise: Promise<Value>;
  readonly resolve: (value: Value) => void;
  readonly reject: (error: unknown) => void;
}

export function createDeferred<Value = void>(): Deferred<Value> {
  let resolve!: (value: Value) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

export function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

/** Rejects with the abort reason once the signal is aborted. */
export function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  });
}

/** Maps each task ID to its status and attempts, e.g. 'succeeded:1'. */
export function describeOutcomes(summary: ExecutionSummary): Record<string, string> {
  const descriptions: Record<string, string> = {};

  for (const [taskId, outcome] of Object.entries(summary.outcomes)) {
    descriptions[taskId] = `${outcome.status}:${outcome.attempts}`;
  }

  return descriptions;
}

export function recordEvents(scheduler: TaskScheduler): LifecycleEvent[] {
  const events: LifecycleEvent[] = [];
  scheduler.subscribe((event) => events.push(event));

  return events;
}

export function listCompletions(events: readonly LifecycleEvent[]): [string, TaskStatus, number][] {
  return events
    .filter((event) => event.type === 'complete')
    .map((event) => [event.taskId, event.status, event.attempts]);
}
