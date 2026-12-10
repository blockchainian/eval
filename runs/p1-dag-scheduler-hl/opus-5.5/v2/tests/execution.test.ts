import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler, type TaskContext, type TaskDefinition } from '../src/index.ts';
import { sleep } from './helpers.ts';

/** Runs the graph and returns the `dependencyOutputs` each task saw, keyed by task ID. */
async function captureDependencyOutputs(
  tasks: readonly Omit<TaskDefinition, 'run'>[]
): Promise<Map<string, Readonly<Record<string, unknown>>>> {
  const seen = new Map<string, Readonly<Record<string, unknown>>>();
  const definitions: TaskDefinition[] = tasks.map((task) => ({
    ...task,
    run: (context: TaskContext) => {
      seen.set(context.taskId, context.dependencyOutputs);

      return `out:${context.taskId}`;
    },
  }));

  const result = await new DagScheduler(definitions).run();
  assert.equal(result.success, true);

  return seen;
}

describe('empty graph', () => {
  it('succeeds immediately with no results and no completion order', async () => {
    const result = await new DagScheduler([]).run();

    assert.equal(result.success, true);
    assert.equal(result.results.size, 0);
    assert.deepEqual([...result.completionOrder], []);
  });
});

describe('dependency outputs', () => {
  it('passes only the direct dependency along a linear chain', async () => {
    const seen = await captureDependencyOutputs([
      { id: 'a' },
      { id: 'b', dependsOn: ['a'] },
      { id: 'c', dependsOn: ['b'] },
    ]);

    assert.deepEqual({ ...seen.get('a') }, {});
    assert.deepEqual({ ...seen.get('b') }, { a: 'out:a' });
    assert.deepEqual({ ...seen.get('c') }, { b: 'out:b' });
  });

  it('gives the diamond sink both branches but not the shared root', async () => {
    const seen = await captureDependencyOutputs([
      { id: 'd', dependsOn: ['b', 'c'] },
      { id: 'b', dependsOn: ['a'] },
      { id: 'c', dependsOn: ['a'] },
      { id: 'a' },
    ]);

    assert.deepEqual({ ...seen.get('b') }, { a: 'out:a' });
    assert.deepEqual({ ...seen.get('c') }, { a: 'out:a' });
    assert.deepEqual({ ...seen.get('d') }, { b: 'out:b', c: 'out:c' });
  });

  it('gives the fan-in sink every fan-out branch and nothing unrelated', async () => {
    const seen = await captureDependencyOutputs([
      { id: 'root' },
      { id: 'x1', dependsOn: ['root'] },
      { id: 'x2', dependsOn: ['root'] },
      { id: 'x3', dependsOn: ['root'] },
      { id: 'sink', dependsOn: ['x1', 'x2', 'x3'] },
      { id: 'unrelated' },
    ]);

    for (const id of ['x1', 'x2', 'x3']) {
      assert.deepEqual({ ...seen.get(id) }, { root: 'out:root' });
    }

    assert.deepEqual({ ...seen.get('sink') }, { x1: 'out:x1', x2: 'out:x2', x3: 'out:x3' });
    assert.deepEqual({ ...seen.get('unrelated') }, {});
  });

  it('freezes the dependency outputs object', async () => {
    const seen = await captureDependencyOutputs([{ id: 'a' }, { id: 'b', dependsOn: ['a'] }]);

    for (const id of ['a', 'b']) {
      const outputs = seen.get(id);
      assert.ok(outputs !== undefined);
      assert.ok(Object.isFrozen(outputs));
      assert.throws(() => {
        (outputs as Record<string, unknown>)['injected'] = 1;
      }, TypeError);
    }
  });

  it('passes non-string outputs through by identity', async () => {
    const payload = { nested: [1, 2, 3] };
    let received: unknown;

    const result = await new DagScheduler([
      { id: 'a', run: () => payload },
      {
        id: 'b',
        dependsOn: ['a'],
        run: (context) => {
          received = context.dependencyOutputs['a'];
        },
      },
    ]).run();

    assert.equal(result.success, true);
    assert.equal(received, payload);
  });

  it('treats a repeated dependency as a single dependency', async () => {
    const calls: string[] = [];
    let outputs: Readonly<Record<string, unknown>> | undefined;

    const result = await new DagScheduler([
      {
        id: 'a',
        run: () => {
          calls.push('a');

          return 'A';
        },
      },
      {
        id: 'b',
        dependsOn: ['a', 'a', 'a'],
        run: (context) => {
          calls.push('b');
          outputs = context.dependencyOutputs;
        },
      },
    ]).run();

    assert.equal(result.success, true);
    assert.deepEqual(calls, ['a', 'b']);
    assert.deepEqual(Object.keys(outputs ?? {}), ['a']);
    assert.deepEqual({ ...outputs }, { a: 'A' });
    assert.equal(result.results.get('a')?.attempts, 1);
    assert.equal(result.results.get('b')?.attempts, 1);
  });
});

describe('task functions', () => {
  it('accepts synchronous and asynchronous functions', async () => {
    const result = await new DagScheduler([
      { id: 'sync', run: () => 'from-sync' },
      {
        id: 'async',
        run: async () => {
          await sleep(5);

          return 'from-async';
        },
      },
      { id: 'promise', run: () => Promise.resolve('from-promise') },
    ]).run();

    assert.equal(result.success, true);
    assert.equal(result.results.get('sync')?.output, 'from-sync');
    assert.equal(result.results.get('async')?.output, 'from-async');
    assert.equal(result.results.get('promise')?.output, 'from-promise');
  });

  it('records a synchronous throw as a failure', async () => {
    const error = new Error('sync boom');

    const result = await new DagScheduler([
      {
        id: 'a',
        run: () => {
          throw error;
        },
      },
    ]).run();

    assert.equal(result.success, false);
    assert.equal(result.results.get('a')?.status, 'failed');
    assert.equal(result.results.get('a')?.error, error);
  });

  it('records an asynchronous rejection as a failure', async () => {
    const error = new Error('async boom');

    const result = await new DagScheduler([
      {
        id: 'a',
        run: async () => {
          await sleep(1);
          throw error;
        },
      },
    ]).run();

    assert.equal(result.success, false);
    assert.equal(result.results.get('a')?.status, 'failed');
    assert.equal(result.results.get('a')?.error, error);
  });
});

describe('task context', () => {
  it('exposes the task ID and an unaborted run signal', async () => {
    const contexts: TaskContext[] = [];
    const record = (context: TaskContext): void => {
      contexts.push(context);
    };

    await new DagScheduler([
      { id: 'a', run: record },
      { id: 'b', dependsOn: ['a'], run: record },
    ]).run();

    assert.deepEqual(
      contexts.map((context) => context.taskId),
      ['a', 'b']
    );

    for (const context of contexts) {
      assert.ok(context.signal instanceof AbortSignal);
      assert.equal(context.signal.aborted, false);
    }
  });

  it('numbers attempts from 1 and increments on each retry', async () => {
    const attempts: number[] = [];

    const result = await new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 3 },
        run: (context) => {
          attempts.push(context.attempt);

          if (context.attempt < 3) {
            throw new Error(`attempt ${context.attempt}`);
          }

          return 'ok';
        },
      },
    ]).run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assert.equal(result.results.get('flaky')?.attempts, 3);
    assert.equal(result.results.get('flaky')?.output, 'ok');
  });
});

describe('run result', () => {
  it('reports a succeeded task with its output and no error key', async () => {
    const result = await new DagScheduler([{ id: 'a', run: () => 42 }]).run();
    const task = result.results.get('a');

    assert.equal(result.success, true);
    assert.ok(task !== undefined);
    assert.equal(task.taskId, 'a');
    assert.equal(task.status, 'succeeded');
    assert.equal(task.attempts, 1);
    assert.equal(task.output, 42);
    assert.ok('output' in task);
    assert.ok(!('error' in task));
  });

  it('reports a failed task with its error, total attempts and no output key', async () => {
    const error = new Error('always');

    const result = await new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: () => {
          throw error;
        },
      },
    ]).run();
    const task = result.results.get('a');

    assert.equal(result.success, false);
    assert.ok(task !== undefined);
    assert.equal(task.taskId, 'a');
    assert.equal(task.status, 'failed');
    assert.equal(task.attempts, 3);
    assert.equal(task.error, error);
    assert.ok('error' in task);
    assert.ok(!('output' in task));
  });

  it('reports skipped dependents with 0 attempts and neither output nor error', async () => {
    const result = await new DagScheduler(
      [
        {
          id: 'bad',
          run: () => {
            throw new Error('bad');
          },
        },
        { id: 'child', dependsOn: ['bad'], run: () => 'never' },
        { id: 'good', run: () => 'fine' },
      ],
      { failureMode: 'continue-on-error' }
    ).run();
    const child = result.results.get('child');

    assert.equal(result.success, false);
    assert.equal(result.results.get('good')?.status, 'succeeded');
    assert.ok(child !== undefined);
    assert.equal(child.taskId, 'child');
    assert.equal(child.status, 'skipped');
    assert.equal(child.attempts, 0);
    assert.ok(!('output' in child));
    assert.ok(!('error' in child));
  });

  it('reports cancelled tasks with 0 attempts and neither output nor error', async () => {
    const result = await new DagScheduler(
      [
        {
          id: 'a',
          run: () => {
            throw new Error('bad');
          },
        },
        { id: 'b', run: () => 'never' },
      ],
      { concurrency: 1 }
    ).run();
    const cancelled = result.results.get('b');

    assert.equal(result.success, false);
    assert.equal(result.results.get('a')?.status, 'failed');
    assert.ok(cancelled !== undefined);
    assert.equal(cancelled.taskId, 'b');
    assert.equal(cancelled.status, 'cancelled');
    assert.equal(cancelled.attempts, 0);
    assert.ok(!('output' in cancelled));
    assert.ok(!('error' in cancelled));
  });

  it('keys results in task definition order', async () => {
    const result = await new DagScheduler([
      { id: 'c', dependsOn: ['a'], run: () => 'c' },
      { id: 'a', run: () => 'a' },
      { id: 'b', run: () => 'b' },
    ]).run();

    assert.deepEqual([...result.results.keys()], ['c', 'a', 'b']);
  });
});

describe('completion order', () => {
  it('lists tasks in the order they finished', async () => {
    const result = await new DagScheduler([
      {
        id: 'a',
        run: async () => {
          await sleep(40);
        },
      },
      {
        id: 'b',
        run: async () => {
          await sleep(2);
        },
      },
      {
        id: 'c',
        run: async () => {
          await sleep(20);
        },
      },
    ]).run();

    assert.deepEqual([...result.completionOrder], ['b', 'c', 'a']);
  });

  it('includes failed tasks but not skipped ones', async () => {
    const result = await new DagScheduler(
      [
        {
          id: 'bad',
          run: () => {
            throw new Error('bad');
          },
        },
        { id: 'child', dependsOn: ['bad'], run: () => 'never' },
        {
          id: 'slow',
          run: async () => {
            await sleep(20);
          },
        },
      ],
      { failureMode: 'continue-on-error' }
    ).run();

    assert.deepEqual([...result.completionOrder], ['bad', 'slow']);
  });
});

describe('reusability', () => {
  it('produces independent results on each run', async () => {
    let runCount = 0;
    const scheduler = new DagScheduler([
      {
        id: 'counter',
        run: () => {
          runCount += 1;

          return runCount;
        },
      },
      {
        id: 'echo',
        dependsOn: ['counter'],
        run: (context) => context.dependencyOutputs['counter'],
      },
    ]);

    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.notEqual(first, second);
    assert.notEqual(first.results, second.results);
    assert.equal(first.results.get('counter')?.output, 1);
    assert.equal(first.results.get('echo')?.output, 1);
    assert.equal(second.results.get('counter')?.output, 2);
    assert.equal(second.results.get('echo')?.output, 2);
    assert.deepEqual([...first.completionOrder], ['counter', 'echo']);
    assert.deepEqual([...second.completionOrder], ['counter', 'echo']);
  });

  it('runs normally after a previous run was cancelled', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 'a' },
      { id: 'b', dependsOn: ['a'], run: () => 'b' },
    ]);
    const controller = new AbortController();
    controller.abort();

    const cancelled = await scheduler.run({ signal: controller.signal });
    const fresh = await scheduler.run();

    assert.equal(cancelled.success, false);
    assert.equal(cancelled.results.get('a')?.status, 'cancelled');
    assert.equal(fresh.success, true);
    assert.equal(fresh.results.get('a')?.attempts, 1);
    assert.equal(fresh.results.get('b')?.output, 'b');
    assert.deepEqual([...fresh.completionOrder], ['a', 'b']);
  });

  it('runs frozen task definitions without mutating them', async () => {
    const runA = (): string => 'a';
    const runB = (): string => 'b';
    const tasks: readonly TaskDefinition[] = Object.freeze([
      Object.freeze({ id: 'b', dependsOn: Object.freeze(['a', 'a']), retry: Object.freeze({ maxRetries: 1 }), run: runB }),
      Object.freeze({ id: 'a', run: runA }),
    ]);
    const scheduler = new DagScheduler(tasks);

    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.deepEqual(tasks, [
      { id: 'b', dependsOn: ['a', 'a'], retry: { maxRetries: 1 }, run: runB },
      { id: 'a', run: runA },
    ]);
  });

  it('leaves mutable task definitions unchanged after running', async () => {
    const runA = (): string => 'a';
    const runB = (): string => 'b';
    const tasks: TaskDefinition[] = [
      { id: 'b', dependsOn: ['a', 'a'], retry: { maxRetries: 2, delayMs: 0 }, run: runB },
      { id: 'a', run: runA },
    ];

    await new DagScheduler(tasks).run();

    assert.deepEqual(tasks, [
      { id: 'b', dependsOn: ['a', 'a'], retry: { maxRetries: 2, delayMs: 0 }, run: runB },
      { id: 'a', run: runA },
    ]);
  });
});
