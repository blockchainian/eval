import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, ValidationError, type Task } from '../src/index.ts';

function createTask(id: string, ...dependencies: string[]): Task {
  return { id, dependencies, run: () => id };
}

describe('Graph validation', () => {
  for (const id of ['', ' \t']) {
    it(`rejects task ID ${JSON.stringify(id)}`, () => {
      assert.throws(() => new TaskScheduler([createTask(id)]).validate(), {
        code: 'INVALID_CONFIG', message: /id/i,
      });
    });
  }

  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects concurrency ${concurrency}`, () => {
      assert.throws(() => new TaskScheduler([], { concurrency }).validate(), {
        code: 'INVALID_CONFIG', message: /concurrency/i,
      });
    });
  }

  it('rejects an unknown failure mode', () => {
    assert.throws(() => new TaskScheduler([], { failureMode: 'ignore' as never }).validate(), {
      code: 'INVALID_CONFIG', message: /failure.?mode/i,
    });
  });

  for (const retry of [
    { maxRetries: -1 }, { maxRetries: 0.5 }, { maxRetries: Infinity },
    { maxRetries: 1, delayMs: -1 }, { maxRetries: 1, delayMs: NaN },
  ]) {
    it(`rejects retries=${retry.maxRetries}, delay=${retry.delayMs}`, () => {
      const task = { ...createTask('build'), retry };
      assert.throws(() => new TaskScheduler([task]).validate(), {
        code: 'INVALID_CONFIG', message: /retr|delay/i,
      });
    });
  }

  it('names the duplicated task', () => {
    assert.throws(() => new TaskScheduler([createTask('build'), createTask('build')]).validate(), {
      code: 'DUPLICATE_TASK', message: /build/,
    });
  });

  it('validates before cancellation or dispatch and names both ends of a missing edge', async () => {
    let invocationCount = 0;
    const scheduler = new TaskScheduler([
      { id: 'build', run: () => invocationCount++ },
      createTask('deploy', 'package'),
    ]);

    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), {
      code: 'UNKNOWN_DEPENDENCY', message: /(?=.*deploy)(?=.*package)/,
    });
    assert.equal(invocationCount, 0);
  });

  it('reports a self-loop', () => {
    assert.throws(() => new TaskScheduler([createTask('a', 'a')]).validate(), {
      code: 'CYCLE', cycle: ['a', 'a'],
    });
  });

  it('reports a closed path without including downstream tasks', () => {
    const scheduler = new TaskScheduler([
      createTask('downstream', 'x'), createTask('x', 'y'), createTask('y', 'z'), createTask('z', 'x'),
    ]);

    assert.throws(() => scheduler.validate(), (error: unknown) => {
      assert.ok(error instanceof ValidationError);
      assert.equal(error.code, 'CYCLE');
      const cycle = error.cycle;
      assert.ok(cycle);
      const paths = [['x', 'y', 'z', 'x'], ['y', 'z', 'x', 'y'], ['z', 'x', 'y', 'z']];
      assert.deepEqual(cycle, paths.find(path => path[0] === cycle[0]));
      return true;
    });
  });
});

describe('Task dependencies', () => {
  it('compares newly ready tasks with all waiting tasks in both ordering and dispatch', async () => {
    const scheduler = new TaskScheduler([
      createTask('z'), createTask('A'), createTask('10', 'A'), createTask('2'),
    ], { concurrency: 1 });
    const startedIds: string[] = [];
    scheduler.subscribe(event => {
      if (event.type === 'start') {
        startedIds.push(event.taskId);
      }
    });

    const expectedIds = ['2', 'A', '10', 'z'];
    assert.deepEqual(scheduler.topologicalOrder(), expectedIds);
    const run = await scheduler.run();
    assert.deepEqual(startedIds, expectedIds);
    assert.deepEqual(run.completionOrder, expectedIds);
  });

  it('succeeds with no tasks', async () => {
    const run = await new TaskScheduler([]).run();

    assert.equal(run.success, true);
    assert.equal(run.results.size, 0);
    assert.deepEqual(run.completionOrder, []);
  });

  it('keeps outputs independent across runs of the same chain', async () => {
    let sequence = 0;
    const scheduler = new TaskScheduler([
      { id: 'first', run: () => ++sequence },
      { id: 'second', dependencies: ['first'], run: ctx => ctx.outputs.get('first') },
      { id: 'last', dependencies: ['second'], run: ctx => [...ctx.outputs] },
    ]);

    const firstRun = await scheduler.run();
    const secondRun = await scheduler.run();

    assert.deepEqual(firstRun.results.get('last')?.output, [['second', 1]]);
    assert.deepEqual(secondRun.results.get('last')?.output, [['second', 2]]);
  });

  it('deduplicates diamond edges and exposes only direct outputs', async () => {
    const dependencies = Object.freeze(['left', 'right', 'left']);
    const scheduler = new TaskScheduler([
      createTask('root'), createTask('unrelated'),
      { id: 'left', dependencies: ['root'], run: ctx => ctx.outputs.get('root') },
      createTask('right', 'root'),
      { id: 'join', dependencies, run: ctx => new Map(ctx.outputs) },
    ]);

    const run = await scheduler.run();

    assert.equal(run.success, true);
    assert.deepEqual(run.results.get('join')?.output, new Map([['left', 'root'], ['right', 'right']]));
  });

  it('waits for every parallel branch before joining', async () => {
    const branchIds = Array.from({ length: 20 }, (_, idx) => String(idx));
    const scheduler = new TaskScheduler([
      createTask('root'),
      ...branchIds.map(id => createTask(id, 'root')),
      { id: 'join', dependencies: branchIds, run: ctx => new Set(ctx.outputs.values()) },
    ]);

    const run = await scheduler.run();

    assert.deepEqual(run.results.get('join')?.output, new Set(branchIds));
    assert.equal(run.completionOrder.at(-1), 'join');
  });
});
