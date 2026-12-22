import type { DagScheduler, ExecutionSummary, LifecycleEvent, TaskStatus } from '../src/index.ts';

export interface Deferred<Output> {
  readonly promise: Promise<Output>;
  readonly resolve: (output: Output) => void;
  readonly reject: (error: unknown) => void;
}

export function createDeferred<Output = void>(): Deferred<Output> {
  let resolve!: (output: Output) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Output>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

/** Lets all pending microtasks and due timers run. */
export function flushEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 5));
}

/** Returns a promise that rejects once the signal is aborted. */
export function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

export function recordEvents(scheduler: DagScheduler): LifecycleEvent[] {
  const events: LifecycleEvent[] = [];
  scheduler.subscribe((event) => {
    events.push(event);
  });
  return events;
}

/** Maps each task ID to its terminal status and attempt count. */
export function describeOutcomes(summary: ExecutionSummary): Record<string, [TaskStatus, number]> {
  const entries = [...summary.outcomes.values()].map(
    ({ taskId, status, attempts }): [string, [TaskStatus, number]] => [taskId, [status, attempts]],
  );
  return Object.fromEntries(entries);
}
