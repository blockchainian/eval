import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  Scheduler,
  UnknownDependencyError,
  type SchedulerOptions,
  type Task,
} from '../src/index.ts';

function task(id: string, ...deps: string[]): Task {
  return { id, deps, run: () => id };
}

describe('graph validation', () => {
  it('rejects missing or blank identifiers', () => {
    for (const id of ['', ' \t\n']) {
      assert.throws(() => new Scheduler([task(id)]).validate(), InvalidConfigurationError);
    }
  });

  it('reports the duplicated identifier', () => {
    const scheduler = new Scheduler([task('a'), task('a')]);
    assert.throws(() => scheduler.validate(), (error: unknown) =>
      error instanceof DuplicateTaskError && error.taskId === 'a');
  });

  it('validates before checking cancellation or invoking independent tasks', async () => {
    let calls = 0;
    const scheduler = new Scheduler([
      { id: 'a', run: () => ++calls },
      task('b', 'missing'),
    ]);
    const isMissing = (error: unknown) => error instanceof UnknownDependencyError
      && error.taskId === 'b' && error.dependencyId === 'missing';

    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), isMissing);
    await assert.rejects(scheduler.run(), isMissing);
    assert.equal(calls, 0);
  });

  it('reports a self-loop', () => {
    const scheduler = new Scheduler([task('a', 'a')]);
    assert.throws(() => scheduler.validate(), { cycle: ['a', 'a'] });
  });

  it('reports only the closed cycle in dependency order', () => {
    const scheduler = new Scheduler([
      task('blocked', 'a'), task('a', 'c'), task('c', 'b'), task('b', 'a'),
    ]);
    assert.throws(() => scheduler.topologicalOrder(), (error: unknown) => {
      assert.ok(error instanceof CycleError);
      const { cycle } = error;
      assert.equal(cycle.length, 4);
      assert.equal(cycle[0], cycle[3]);
      const start = cycle.indexOf('a');
      const ring = cycle.slice(0, -1);
      assert.deepEqual([...ring.slice(start), ...ring.slice(0, start)], ['a', 'c', 'b']);
      return true;
    });
  });

  it('accepts only a positive integer or Infinity for concurrency', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new Scheduler([], { concurrency }).validate(), /concurrency/i);
    }
    new Scheduler([], { concurrency: Infinity }).validate();
  });

  it('rejects unknown failure modes', () => {
    const options = { failureMode: 'ignore' } as unknown as SchedulerOptions;
    assert.throws(() => new Scheduler([], options).validate(), /failure.?mode/i);
  });

  it('rejects invalid retry counts and delays', () => {
    for (const retry of [
      ...[-1, 0.5, Infinity, NaN].map(maxRetries => ({ maxRetries })),
      ...[-1, Infinity, NaN].map(delayMs => ({ maxRetries: 1, delayMs })),
    ]) {
      const scheduler = new Scheduler([{ ...task('a'), retry }]);
      assert.throws(() => scheduler.validate(), InvalidConfigurationError);
    }
  });
});

describe('dependency order and outputs', () => {
  it('compares newly available IDs with the existing queue using JS string order', async () => {
    const scheduler = new Scheduler([
      task('a'), task('2'), task('Z', '10'), task('10'), task('A', '10', '10'),
    ], { concurrency: 1 });
    const expected = ['10', '2', 'A', 'Z', 'a'];
    const starts: string[] = [];
    scheduler.on('task:start', event => starts.push(event.taskId));

    assert.deepEqual(scheduler.topologicalOrder(), expected);
    await scheduler.run();
    assert.deepEqual(starts, expected);
  });

  it('succeeds immediately on an empty graph', async () => {
    const summary = await new Scheduler([]).run();
    assert.deepEqual(summary, { success: true, results: new Map(), order: [] });
  });

  it('passes only direct outputs down a chain, including undefined', async () => {
    const scheduler = new Scheduler([
      task('unrelated'),
      task('first'),
      { id: 'middle', deps: ['first'], run: () => undefined },
      { id: 'last', deps: ['middle'], run: ({ outputs }) => [...outputs] },
    ]);
    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('last'), {
      taskId: 'last', status: 'succeeded', attempts: 1, output: [['middle', undefined]],
    });
  });

  it('joins a diamond once with deduplicated inputs', async () => {
    const scheduler = new Scheduler([
      { id: 'root', run: () => 3 },
      { id: 'left', deps: ['root'], run: ({ outputs }) => Number(outputs.get('root')) + 1 },
      { id: 'right', deps: ['root'], run: ({ outputs }) => Number(outputs.get('root')) * 2 },
      { id: 'join', deps: ['left', 'right', 'left'], run: ({ outputs }) => new Map(outputs) },
    ]);
    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1,
      output: new Map([['left', 4], ['right', 6]]),
    });
  });

  it('isolates overlapping runs without modifying frozen task definitions', async () => {
    const deps = Object.freeze(['a', 'a']);
    let calls = 0;
    const tasks: Task[] = [
      { id: 'a', run: () => ++calls },
      { id: 'b', deps, run: ({ outputs }) => outputs.get('a') },
    ];
    tasks.forEach(Object.freeze);
    const scheduler = new Scheduler(Object.freeze(tasks));

    const [first, second] = await Promise.all([scheduler.run(), scheduler.run()]);
    assert.notEqual(first.results, second.results);
    assert.notEqual(first.order, second.order);
    assert.deepEqual(first.results.get('b'), {
      taskId: 'b', status: 'succeeded', attempts: 1, output: 1,
    });
    assert.deepEqual(second.results.get('b'), {
      taskId: 'b', status: 'succeeded', attempts: 1, output: 2,
    });
  });
});
