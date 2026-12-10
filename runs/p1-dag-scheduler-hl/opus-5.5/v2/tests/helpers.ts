import type { DagScheduler, SchedulerEvent, TaskDefinition } from '../src/index.ts';

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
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

/** Subscribes to the scheduler and collects every event it emits, in order. */
export function recordEvents(scheduler: DagScheduler): SchedulerEvent[] {
  const events: SchedulerEvent[] = [];
  scheduler.subscribe((event) => {
    events.push(event);
  });

  return events;
}

/** Task IDs of `taskStart` events, in emission order. */
export function listStarts(events: readonly SchedulerEvent[]): string[] {
  return events.filter((event) => event.type === 'taskStart').map((event) => event.taskId);
}

/**
 * Resolves once `signal` aborts, or after `timeoutMs` so a broken scheduler
 * fails the test instead of hanging it. Returns whether the signal aborted.
 */
export function waitForAbort(signal: AbortSignal, timeoutMs = 1000): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(signal.aborted);
    }, timeoutMs);

    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve(true);
      },
      { once: true },
    );
  });
}

/** Wraps a task so the test can read how many times it was invoked; `run` defaults to returning the ID. */
export function countCalls(
  definition: Omit<TaskDefinition, 'run'> & { run?: TaskDefinition['run'] },
): { task: TaskDefinition; calls: () => number } {
  let count = 0;
  const run = definition.run ?? (() => definition.id);

  const task: TaskDefinition = {
    ...definition,
    run: (context) => {
      count += 1;

      return run(context);
    },
  };

  return { task, calls: () => count };
}
