import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  Scheduler, CycleError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError,
  type SchedulerOptions, type Task,
} from '../src/index.ts';

function task(id: string, ...deps: string[]): Task {
  return { id, deps, run: () => id };
}

describe('graph validation', () => {
  for (const id of ['', ' \t\n']) {
    it(`rejects blank ID ${JSON.stringify(id)}`, () => {
      assert.throws(() => new Scheduler([task(id)]).validate(), InvalidConfigError);
    });
  }

  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects concurrency ${concurrency}`, () => {
      assert.throws(() => new Scheduler([], { concurrency }).validate(), {
        name: InvalidConfigError.name, setting: 'concurrency',
      });
    });
  }

  it('rejects unsupported failure modes', () => {
    const options = { failureMode: 'ignore' } as unknown as SchedulerOptions;
    assert.throws(() => new Scheduler([], options).validate(), {
      name: InvalidConfigError.name, setting: 'failureMode',
    });
  });

  for (const retry of [
    { maxRetries: -1 }, { maxRetries: 0.5 }, { maxRetries: Infinity }, { maxRetries: NaN },
    { maxRetries: 1, delayMs: -1 }, { maxRetries: 1, delayMs: Infinity },
    { maxRetries: 1, delayMs: NaN },
  ]) {
    it(`rejects retry count ${retry.maxRetries} and delay ${retry.delayMs}`, () => {
      assert.throws(() => new Scheduler([{ ...task('a'), retry }]).validate(), InvalidConfigError);
    });
  }

  it('identifies the duplicate task', () => {
    assert.throws(() => new Scheduler([task('a'), task('b'), task('b')]).validate(), {
      name: DuplicateTaskError.name, taskId: 'b',
    });
  });

  it('reports unknown dependencies before dispatch even on a cancelled run', async () => {
    let calls = 0;
    const scheduler = new Scheduler([
      { id: 'a', run: () => ++calls },
      task('b', 'missing'),
    ]);
    const expected = { name: UnknownDependencyError.name, taskId: 'b', dependencyId: 'missing' };
    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), expected);
    await assert.rejects(scheduler.run(), expected);
    assert.equal(calls, 0);
  });

  it('reports a self-loop', () => {
    assert.throws(() => new Scheduler([task('a', 'a')]).validate(), {
      name: CycleError.name, cycle: ['a', 'a'],
    });
  });

  it('reports a closed walk along dependency edges without the blocked tail', () => {
    const scheduler = new Scheduler([
      task('blocked', 'x'), task('x', 'z'), task('y', 'x'), task('z', 'y'),
    ]);
    assert.throws(() => scheduler.topologicalOrder(), (error: unknown) => {
      assert.ok(error instanceof CycleError);
      assert.equal(error.cycle.length, 4);
      const start = ['x', 'z', 'y'].indexOf(error.cycle[0]!);
      assert.ok(start >= 0);
      const walk = ['x', 'z', 'y', 'x', 'z', 'y'];
      assert.deepEqual(error.cycle, walk.slice(start, start + 4));
      return true;
    });
  });
});

describe('graph execution', () => {
  it('exposes only a read-only output view, including inside forEach', async () => {
    const scheduler = new Scheduler([
      task('a'),
      {
        id: 'b', deps: ['a'],
        run({ outputs }) {
          const observations: unknown[] = ['set' in outputs];
          outputs.forEach((output, id, view) => {
            observations.push(output, id, view === outputs, 'set' in view);
          });
          return observations;
        },
      },
    ]);
    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('b'), {
      taskId: 'b', status: 'succeeded', attempts: 1, output: [false, 'a', 'a', true, false],
    });
  });

  it('succeeds with no tasks', async () => {
    const summary = await new Scheduler([]).run();
    assert.equal(summary.success, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });

  it('compares newly ready tasks with queued siblings by JS string order', async () => {
    const scheduler = new Scheduler([
      task('b'), task('11', 'A'), task('A'), task('2'), task('10', '11'),
    ], { concurrency: 1 });
    const expected = ['2', 'A', '11', '10', 'b'];
    scheduler.validate();
    assert.deepEqual(scheduler.topologicalOrder(), expected);

    const starts: string[] = [];
    scheduler.on('task:start', ({ taskId }) => starts.push(taskId));
    const summary = await scheduler.run();
    assert.deepEqual(starts, expected);
    assert.deepEqual(summary.order, expected);
  });

  it('propagates only direct outputs through a chain across independent runs', async () => {
    let seed = 0;
    const tasks: readonly Task[] = [
      { id: 'a', run: () => ++seed },
      { id: 'b', deps: ['a'], run: ({ outputs }) => Number(outputs.get('a')) + 1 },
      { id: 'c', deps: ['b'], run: ({ outputs }) => [...outputs] },
    ];
    for (const definition of tasks) {
      Object.freeze(definition.deps);
      Object.freeze(definition);
    }
    const scheduler = new Scheduler(Object.freeze(tasks));
    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.deepEqual(first.results.get('c'), {
      taskId: 'c', attempts: 1, status: 'succeeded', output: [['b', 2]],
    });
    assert.deepEqual(second.results.get('c'), {
      taskId: 'c', attempts: 1, status: 'succeeded', output: [['b', 3]],
    });
  });

  for (const width of [2, 32]) {
    it(`joins ${width} branches, deduplicating inputs and excluding unrelated tasks`, async () => {
      const branches = Array.from({ length: width }, (_, index) => 'branch-' + index);
      const tasks: Task[] = branches.map(id => ({
        id, deps: ['root', 'root'],
        run: ({ taskId, outputs }) => [taskId, ...outputs],
      }));
      const scheduler = new Scheduler([
        task('other'), { id: 'root', run: () => undefined }, ...tasks,
        { id: 'join', deps: [...branches, ...branches], run: ({ outputs }) => new Map(outputs) },
      ], { concurrency: Infinity });
      const summary = await scheduler.run();
      assert.ok(summary.success);
      const expected = new Map(branches.map(id => [id, [id, ['root', undefined]]]));
      assert.deepEqual(summary.results.get('join'), {
        taskId: 'join', status: 'succeeded', attempts: 1, output: expected,
      });
    });
  }
});
