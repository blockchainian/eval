import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, ValidationError, type SchedulerOptions } from '../src/index.ts';

function task(id: string, ...dependencies: string[]) {
  return { id, dependencies, run: () => id };
}

describe('TaskScheduler validation', () => {
  it('rejects empty and blank identifiers', () => {
    for (const id of ['', ' \t']) {
      const scheduler = new TaskScheduler([task(id)]);
      assert.throws(() => scheduler.validate(), { code: 'INVALID_CONFIG', setting: 'id' });
    }
  });

  it('identifies the duplicate task', () => {
    const scheduler = new TaskScheduler([task('a'), task('b'), task('a')]);
    assert.throws(() => scheduler.validate(), { code: 'DUPLICATE_ID', taskId: 'a' });
  });

  it('names both ends of an unknown dependency', () => {
    const scheduler = new TaskScheduler([task('a', 'missing')]);
    assert.throws(() => scheduler.validate(), {
      code: 'UNKNOWN_DEPENDENCY', taskId: 'a', dependencyId: 'missing',
    });
  });

  it('reports a self-loop', () => {
    const scheduler = new TaskScheduler([task('a', 'a')]);
    assert.throws(() => scheduler.validate(), { code: 'CYCLE', cycle: ['a', 'a'] });
  });

  it('reports the closed cycle without the path leading into it', () => {
    const scheduler = new TaskScheduler([
      task('outside', 'a'), task('a', 'c'), task('b', 'a'), task('c', 'b'),
    ]);
    assert.throws(() => scheduler.topologicalOrder(), (error: unknown) => {
      assert.ok(error instanceof ValidationError);
      assert.equal(error.code, 'CYCLE');
      const cycle = error.cycle!;
      const start = ['a', 'c', 'b'].indexOf(cycle[0]!);
      assert.ok(start >= 0);
      assert.deepEqual(cycle, ['a', 'c', 'b', 'a', 'c', 'b'].slice(start, start + 4));
      return true;
    });
  });

  it('rejects invalid concurrency limits', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      const scheduler = new TaskScheduler([], { concurrency });
      assert.throws(() => scheduler.validate(), { code: 'INVALID_CONFIG', setting: 'concurrency' });
    }
  });

  it('rejects an unknown failure mode', () => {
    const scheduler = new TaskScheduler([], { failureMode: 'invalid' } as unknown as SchedulerOptions);
    assert.throws(() => scheduler.validate(), { code: 'INVALID_CONFIG', setting: 'failureMode' });
  });

  it('rejects invalid retry counts and delays', () => {
    const policies = [
      ...[-1, 0.5, Infinity, NaN].map(maxRetries => ({ maxRetries })),
      ...[-1, Infinity, NaN].map(delayMs => ({ maxRetries: 1, delayMs })),
    ];
    for (const retry of policies) {
      const scheduler = new TaskScheduler([{ ...task('a'), retry }]);
      assert.throws(() => scheduler.validate(), { code: 'INVALID_CONFIG', setting: 'retry' });
    }
  });

  it('validates the entire graph before dispatch or cancellation', async () => {
    const calls: string[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => calls.push('a') }, task('b', 'b'),
    ]);

    await assert.rejects(scheduler.run(), { code: 'CYCLE' });
    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), { code: 'CYCLE' });
    assert.deepEqual(calls, []);
  });
});

describe('TaskScheduler topological order', () => {
  it('orders newly ready and waiting tasks together by JS string comparison', () => {
    const scheduler = new TaskScheduler([
      task('z'), task('a', 'Z', 'Z'), task('Z', '2'), task('2'), task('10'),
    ]);

    assert.deepEqual(scheduler.topologicalOrder(), ['10', '2', 'Z', 'a', 'z']);
  });
});
