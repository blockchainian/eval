import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { GraphValidationError, TaskScheduler } from '../src/index.ts';

function assertValidationError(code: string, ...details: string[]) {
  return (error: unknown) => {
    assert.ok(error instanceof GraphValidationError);
    assert.equal(error.code, code);

    for (const detail of details) {
      assert.ok(
        error.message.toLowerCase().includes(detail.toLowerCase()),
        `Expected "${error.message}" to include "${detail}"`,
      );
    }

    return true;
  };
}

describe('graph validation', () => {
  const run = () => undefined;

  test('rejects empty and whitespace-only task IDs', () => {
    for (const id of ['', ' \t\n']) {
      assert.throws(
        () => new TaskScheduler([{ id, run }]).validate(),
        assertValidationError('invalid-configuration', 'id'),
      );
    }
  });

  test('identifies the duplicated task ID', () => {
    assert.throws(
      () => new TaskScheduler([{ id: 'duplicate', run }, { id: 'duplicate', run }]).validate(),
      assertValidationError('duplicate-task', 'duplicate'),
    );
  });

  test('identifies the task and its missing dependency', () => {
    assert.throws(
      () => new TaskScheduler([{ id: 'reader', dependencies: ['absent'], run }]).validate(),
      assertValidationError('unknown-dependency', 'reader', 'absent'),
    );
  });

  test('rejects a self-loop and reports its closed sequence', () => {
    assert.throws(
      () => new TaskScheduler([{ id: 'self', dependencies: ['self'], run }]).validate(),
      (error: unknown) => {
        assert.ok(error instanceof GraphValidationError);
        assert.equal(error.code, 'cycle');
        assert.deepEqual(error.cycle, ['self', 'self']);

        return true;
      },
    );
  });

  test('reports an ordered closed sequence for a cycle inside a larger graph', () => {
    const dependencies: Readonly<Record<string, readonly string[]>> = {
      entry: ['c'],
      c: ['b'],
      b: ['a'],
      a: ['c'],
      independent: [],
    };
    const tasks = Object.entries(dependencies).map(([id, taskDependencies]) => ({
      id, dependencies: taskDependencies, run,
    }));

    assert.throws(
      () => new TaskScheduler(tasks).validate(),
      (error: unknown) => {
        assert.ok(error instanceof GraphValidationError);
        assert.equal(error.code, 'cycle');
        assert.ok(error.cycle);
        const cycle = error.cycle;
        assert.equal(cycle.length, 4);
        assert.equal(cycle[0], cycle.at(-1));
        assert.deepEqual(new Set(cycle.slice(0, -1)), new Set(['a', 'b', 'c']));

        for (const [index, id] of cycle.slice(0, -1).entries()) {
          assert.ok(dependencies[id]?.some(dependency => dependency === cycle[index + 1]));
        }

        return true;
      },
    );
  });

  test('rejects invalid concurrency limits', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(
        () => new TaskScheduler([], { concurrency }).validate(),
        assertValidationError('invalid-configuration', 'concurrency'),
      );
    }
  });

  test('rejects an invalid failure mode', () => {
    const failureMode = 'ignore-errors' as 'continue-on-error';
    assert.throws(
      () => new TaskScheduler([], { failureMode }).validate(),
      assertValidationError('invalid-configuration', 'failureMode'),
    );
  });

  test('identifies invalid retry counts and delays', () => {
    for (const maxRetries of [-1, 0.5, Infinity, NaN]) {
      assert.throws(
        () => new TaskScheduler([{ id: 'retrying', retry: { maxRetries }, run }]).validate(),
        assertValidationError('invalid-configuration', 'maxRetries'),
      );
    }

    for (const delayMs of [-1, Infinity, NaN]) {
      assert.throws(
        () => new TaskScheduler([{ id: 'retrying', retry: { maxRetries: 1, delayMs }, run }]).validate(),
        assertValidationError('invalid-configuration', 'delayMs'),
      );
    }
  });

  test('rejects an invalid graph before dispatch even when already cancelled', async () => {
    const scheduler = new TaskScheduler([
      { id: 'available', run: () => assert.fail('Invalid graph started a task') },
      { id: 'reader', dependencies: ['absent'], run },
    ], { signal: AbortSignal.abort() });

    await assert.rejects(scheduler.run(), assertValidationError('unknown-dependency', 'reader', 'absent'));
  });

  test('chooses the smallest currently ready ID using JavaScript string comparison', () => {
    const scheduler = new TaskScheduler([
      { id: 'z', run },
      { id: 'a', run },
      { id: 'A', dependencies: ['a'], run },
      { id: 'B', run },
      { id: '0', dependencies: ['A', 'B'], run },
    ]);

    assert.deepEqual(scheduler.validate(), ['B', 'a', 'A', '0', 'z']);
    assert.deepEqual(scheduler.validate(), ['B', 'a', 'A', '0', 'z']);
  });
});

describe('graph execution', () => {
  test('succeeds with empty results and completion order for an empty graph', async () => {
    const summary = await new TaskScheduler([]).run();

    assert.equal(summary.success, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  test('passes only direct outputs through a linear chain', async () => {
    const scheduler = new TaskScheduler([
      {
        id: 'finish',
        dependencies: ['transform'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual([...dependencyOutputs], [['transform', 42]]);

          return 'done';
        },
      },
      {
        id: 'transform',
        dependencies: ['seed'],
        run: ({ taskId, attempt, signal, dependencyOutputs }) => {
          assert.equal(taskId, 'transform');
          assert.equal(attempt, 1);
          assert.ok(signal instanceof AbortSignal);
          assert.equal(signal.aborted, false);
          assert.deepEqual([...dependencyOutputs], [['seed', 21]]);
          assert.equal('set' in dependencyOutputs, false);
          assert.equal('delete' in dependencyOutputs, false);
          assert.equal('clear' in dependencyOutputs, false);

          return 42;
        },
      },
      { id: 'seed', run: async ({ dependencyOutputs }) => {
        assert.equal(dependencyOutputs.size, 0);

        return 21;
      } },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['seed', 'transform', 'finish']);
    for (const [taskId, output] of [['seed', 21], ['transform', 42], ['finish', 'done']] as const) {
      assert.deepEqual(summary.results.get(taskId), { taskId, status: 'succeeded', attempts: 1, output });
    }
  });

  test('joins both arms of a diamond and deduplicates repeated dependencies', async () => {
    const scheduler = new TaskScheduler([
      {
        id: 'join',
        dependencies: ['right', 'left', 'right'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual(new Map(dependencyOutputs), new Map([['left', 'left'], ['right', 'right']]));

          return dependencyOutputs.size;
        },
      },
      {
        id: 'right',
        dependencies: ['root', 'root'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual([...dependencyOutputs], [['root', undefined]]);

          return 'right';
        },
      },
      {
        id: 'left',
        dependencies: ['root'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual([...dependencyOutputs], [['root', undefined]]);

          return 'left';
        },
      },
      { id: 'root', run: () => undefined },
    ]);

    assert.deepEqual(scheduler.validate(), ['root', 'left', 'right', 'join']);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1, output: 2,
    });
  });

  test('waits for every branch in a fan-in and excludes unrelated outputs', async () => {
    const slow = Promise.withResolvers<string>();
    const fast = Promise.withResolvers<string>();
    const root = Promise.withResolvers<string>();
    const unrelatedCompleted = Promise.withResolvers<void>();
    const fastCompleted = Promise.withResolvers<void>();
    const allStarted = Promise.withResolvers<void>();
    const started: string[] = [];
    const scheduler = new TaskScheduler([
      {
        id: 'join',
        dependencies: ['fast', 'middle', 'slow'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual(new Map(dependencyOutputs), new Map<string, unknown>([
            ['fast', 'fast output'], ['middle', 0], ['slow', 'slow output'],
          ]));

          return 'joined';
        },
      },
      { id: 'unrelated', run: () => 'unrelated output' },
      { id: 'slow', dependencies: ['root'], run: () => slow.promise },
      { id: 'middle', dependencies: ['root'], run: () => 0 },
      { id: 'fast', dependencies: ['root'], run: () => fast.promise },
      { id: 'root', run: () => root.promise },
    ]);
    scheduler.subscribe(event => {
      if (event.type === 'start') {
        started.push(event.taskId);
        if (event.taskId === 'slow') {
          allStarted.resolve();
        }
      }

      if (event.type === 'completion' && event.taskId === 'fast') {
        fastCompleted.resolve();
      }

      if (event.type === 'completion' && event.taskId === 'unrelated') {
        unrelatedCompleted.resolve();
      }
    });

    const running = scheduler.run();
    await unrelatedCompleted.promise;
    assert.deepEqual(started, ['root', 'unrelated']);

    root.resolve('root output');
    await allStarted.promise;
    assert.deepEqual(started, ['root', 'unrelated', 'fast', 'middle', 'slow']);

    fast.resolve('fast output');
    await fastCompleted.promise;
    assert.ok(!started.includes('join'));
    slow.resolve('slow output');
    const summary = await running;

    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['unrelated', 'root', 'middle', 'fast', 'slow', 'join']);
    assert.deepEqual(summary.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1, output: 'joined',
    });
  });

  test('keeps overlapping runs independent and leaves task definitions intact', async () => {
    const first = Promise.withResolvers<string>();
    const second = Promise.withResolvers<string>();
    const gates = [first, second];
    const bothStarted = Promise.withResolvers<void>();
    const contexts: { attempt: number; signal: AbortSignal }[] = [];
    const definitions = Object.freeze([
      Object.freeze({
        id: 'source',
        retry: Object.freeze({ maxRetries: 0 }),
        run: (context: { attempt: number; signal: AbortSignal }) => {
          const gate = gates[contexts.length];
          assert.ok(gate);
          contexts.push(context);
          if (contexts.length === 2) {
            bothStarted.resolve();
          }

          return gate.promise;
        },
      }),
      Object.freeze({
        id: 'consumer',
        dependencies: Object.freeze(['source', 'source']),
        run: ({ dependencyOutputs }: { dependencyOutputs: ReadonlyMap<string, unknown> }) => (
          dependencyOutputs.get('source')
        ),
      }),
    ] as const);
    const scheduler = new TaskScheduler(definitions, { concurrency: 1 });
    const controller = new AbortController();

    const firstRun = scheduler.run({ signal: controller.signal });
    const secondRun = scheduler.run();
    await bothStarted.promise;
    controller.abort();

    assert.equal(contexts[0]?.signal.aborted, true);
    assert.equal(contexts[1]?.signal.aborted, false);
    assert.deepEqual(contexts.map(context => context.attempt), [1, 1]);

    second.resolve('second');
    const secondSummary = await secondRun;
    first.resolve('first');
    const firstSummary = await firstRun;

    assert.equal(secondSummary.success, true);
    assert.deepEqual(secondSummary.results.get('consumer'), {
      taskId: 'consumer', status: 'succeeded', attempts: 1, output: 'second',
    });
    assert.deepEqual(secondSummary.completionOrder, ['source', 'consumer']);
    assert.equal(firstSummary.success, false);
    assert.deepEqual(firstSummary.results.get('source'), {
      taskId: 'source', status: 'succeeded', attempts: 1, output: 'first',
    });
    assert.equal(firstSummary.results.get('consumer')?.status, 'cancelled');
    assert.deepEqual(firstSummary.completionOrder, ['source']);
    assert.deepEqual(definitions[1].dependencies, ['source', 'source']);
  });
});
