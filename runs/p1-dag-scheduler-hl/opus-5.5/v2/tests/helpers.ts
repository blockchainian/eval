import assert from 'node:assert/strict';
import type { RunSummary, Scheduler, SchedulerEvent, TaskDefinition, TaskStatus } from '../src/index.ts';

export interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

export function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Lets every pending microtask and zero-delay timer run. */
export async function flush(): Promise<void> {
  await sleep(0);
  await sleep(0);
}

/** Resolves when the signal aborts; rejects with `error` if given. */
export function waitForAbort(signal: AbortSignal, error?: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const settle = (): void => {
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    };
    if (signal.aborted) {
      settle();
      return;
    }
    signal.addEventListener('abort', settle, { once: true });
  });
}

export function recordEvents(scheduler: Scheduler): { events: SchedulerEvent[]; unsubscribe: () => void } {
  const events: SchedulerEvent[] = [];
  const unsubscribe = scheduler.subscribe((event) => {
    events.push(event);
  });
  return { events, unsubscribe };
}

/** Tracks a promise's settlement so tests can assert it is still pending. */
export function track<T>(promise: Promise<T>): { readonly settled: boolean; readonly promise: Promise<T> } {
  const state = { settled: false, promise };
  promise.then(
    () => {
      state.settled = true;
    },
    () => {
      state.settled = true;
    },
  );
  return state;
}

/** Compact `id -> [status, attempts]` view of a summary, in the summary's key order. */
export function statuses(summary: RunSummary): Array<[string, TaskStatus, number]> {
  return [...summary.tasks.values()].map((outcome) => [outcome.taskId, outcome.status, outcome.attempts]);
}

export function startedTasks(events: readonly SchedulerEvent[]): string[] {
  return events.filter((event) => event.type === 'taskStart').map((event) => `${event.taskId}#${event.attempt}`);
}

/** Builds an `assert.throws` / `assert.rejects` matcher for an error class plus expected fields. */
export function matchError(
  errorClass: abstract new (...args: never[]) => Error,
  fields: Record<string, unknown>,
): (error: unknown) => boolean {
  return (error) => {
    assert.ok(error instanceof errorClass, `expected ${errorClass.name}, got ${String(error)}`);
    const actual: Record<string, unknown> = {};
    for (const key of Object.keys(fields)) {
      actual[key] = (error as unknown as Record<string, unknown>)[key];
    }
    assert.deepEqual(actual, fields);
    return true;
  };
}

/** Counts concurrently active sections and records the peak. */
export function createActivityTracker(): { enter(): void; exit(): void; readonly active: number; readonly peak: number } {
  let active = 0;
  let peak = 0;
  return {
    enter() {
      active += 1;
      peak = Math.max(peak, active);
    },
    exit() {
      active -= 1;
    },
    get active() {
      return active;
    },
    get peak() {
      return peak;
    },
  };
}

export function deepFreeze(tasks: TaskDefinition[]): readonly TaskDefinition[] {
  for (const task of tasks) {
    if (task.dependsOn !== undefined) {
      Object.freeze(task.dependsOn);
    }
    if (task.retry !== undefined) {
      Object.freeze(task.retry);
    }
    Object.freeze(task);
  }
  return Object.freeze(tasks);
}

export function noop(): void {}
