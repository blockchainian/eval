import type { DagScheduler, LifecycleEvent, RunSummary, TaskDefinition, TaskStatus } from '../src/index.ts';

export interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

/** A promise settled by the test, used to control when a task finishes. */
export function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

/** Lets every pending promise reaction run, so the scheduler does all it can without new input. */
export function flushPromises(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** Subscribes to the scheduler and returns the live list of events it delivers. */
export function recordEvents(scheduler: DagScheduler): LifecycleEvent[] {
  const events: LifecycleEvent[] = [];
  scheduler.subscribe((event) => {
    events.push(event);
  });
  return events;
}

/** Reduces a summary to [status, attempts] by task ID. */
export function describeOutcomes(summary: RunSummary): Record<string, [TaskStatus, number]> {
  const entries = [...summary.outcomes.values()].map(
    ({ taskId, status, attempts }): [string, [TaskStatus, number]] => [taskId, [status, attempts]],
  );
  return Object.fromEntries(entries);
}

/** Creates tasks "0", "1", ... where each depends on the previous one and outputs its position. */
export function createChain(length: number): TaskDefinition[] {
  return Array.from({ length }, (_, position) => ({
    id: String(position),
    dependencies: position === 0 ? [] : [String(position - 1)],
    run: () => position,
  }));
}
