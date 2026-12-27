import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  TaskScheduler,
  UnknownDependencyError,
  type SchedulerOptions,
  type Task,
} from '../src/index.ts';

function createTask(id: string, ...dependencies: string[]): Task {
  return { id, dependencies, run: () => id };
}

describe('Task graph validation', () => {
  for (const id of ['', '  \t']) {
    it(`rejects task ID ${JSON.stringify(id)}`, () => {
      const scheduler = new TaskScheduler([createTask(id)]);
      assert.throws(() => scheduler.validate(), InvalidConfigurationError);
    });
  }

  it('reports the duplicated ID', () => {
    const scheduler = new TaskScheduler([createTask('a'), createTask('b'), createTask('a')]);
    assert.throws(() => scheduler.validate(), { name: DuplicateTaskError.name, taskId: 'a' });
  });

  it('identifies both ends of a missing dependency before execution or cancellation', async () => {
    let invocationCount = 0;
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => invocationCount++ },
      createTask('b', 'missing'),
    ]);
    const expectedError = {
      name: UnknownDependencyError.name,
      taskId: 'b',
      dependencyId: 'missing',
    };

    await assert.rejects(scheduler.run(), expectedError);
    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), expectedError);
    assert.equal(invocationCount, 0);
  });

  it('reports a self-loop', () => {
    const scheduler = new TaskScheduler([createTask('a', 'a')]);
    assert.throws(() => scheduler.validate(), { name: DependencyCycleError.name, cycle: ['a', 'a'] });
  });

  it('reports a closed dependency path excluding the acyclic prefix', () => {
    const scheduler = new TaskScheduler([
      createTask('entry', 'x'),
      createTask('x', 'z'),
      createTask('z', 'y'),
      createTask('y', 'x'),
    ]);

    assert.throws(() => scheduler.topologicalOrder(), (error: unknown) => {
      assert.ok(error instanceof DependencyCycleError);
      const cycle = error.cycle;
      const start = cycle.indexOf('x');
      assert.equal(cycle[0], cycle[3]);
      assert.deepEqual([...cycle.slice(start, -1), ...cycle.slice(0, start)], ['x', 'z', 'y']);
      return true;
    });
  });

  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects concurrency ${concurrency}`, () => {
      const scheduler = new TaskScheduler([], { concurrency });
      assert.throws(() => scheduler.validate(), InvalidConfigurationError);
    });
  }

  it('rejects an unknown failure mode', () => {
    const options = { failureMode: 'ignore' } as unknown as SchedulerOptions;
    const scheduler = new TaskScheduler([], options);
    assert.throws(() => scheduler.validate(), InvalidConfigurationError);
  });

  for (const retry of [
    { maxRetries: -1 },
    { maxRetries: 0.5 },
    { maxRetries: Infinity },
    { maxRetries: 1, delayMs: -1 },
    { maxRetries: 1, delayMs: NaN },
    { maxRetries: 1, delayMs: Infinity },
  ]) {
    it(`rejects ${Object.entries(retry).map(([key, n]) => `${key}=${n}`).join(', ')}`, () => {
      const scheduler = new TaskScheduler([{ ...createTask('a'), retry }]);
      assert.throws(() => scheduler.validate(), InvalidConfigurationError);
    });
  }
});

describe('Ready task ordering', () => {
  it('compares newly ready tasks with waiting tasks using JavaScript string order', async () => {
    const startedIds: string[] = [];
    const tasks = [
      createTask('z'),
      createTask('a', 'Z', 'Z'),
      createTask('Z'),
      createTask('10'),
      createTask('2'),
    ];
    const scheduler = new TaskScheduler(tasks, { concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type === 'start') {
        startedIds.push(event.taskId);
      }
    });

    scheduler.validate();
    const expectedOrder = ['10', '2', 'Z', 'a', 'z'];
    assert.deepEqual(scheduler.topologicalOrder(), expectedOrder);

    await scheduler.run();
    assert.deepEqual(startedIds, expectedOrder);
  });
});
