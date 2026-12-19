import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  Scheduler, ValidationError, topologicalOrder, validate, type SchedulerOptions, type Task,
} from '../src/index.ts';

function task(id: string, ...dependencies: string[]): Task {
  return { id, dependencies, run: () => id };
}

describe('Graph validation', () => {
  it('identifies blank IDs, duplicate IDs and missing dependencies', () => {
    for (const id of ['', ' ', '\t\n']) {
      assert.throws(() => validate([task(id)]), /invalid task id/i);
    }

    assert.throws(() => validate([task('alpha'), task('alpha')]), /duplicate.*alpha/i);
    assert.throws(() => validate([task('child', 'missing')]), /unknown dependency.*missing.*child/i);
  });

  it('reports a closed dependency path without unrelated or downstream nodes', () => {
    for (const cycle of [['self', 'self'], ['a', 'c', 'b', 'a']]) {
      const nodes = cycle.slice(0, -1).map((id, index) => task(id, cycle[index + 1]!));
      const tasks = [task('downstream', cycle[0]!), task('free'), ...nodes];
      assert.throws(() => topologicalOrder(tasks), (error: unknown) => {
        assert.ok(error instanceof ValidationError);
        assert.deepEqual(error.cycle, cycle);
        return true;
      });
    }
  });

  it('rejects invalid limits and failure modes', () => {
    for (const concurrency of [-Infinity, -1, 0, 1.5, NaN]) {
      assert.throws(() => validate([], { concurrency }), /concurrency/i);
    }
    const invalidMode = { failureMode: 'ignore' };
    assert.throws(() => validate([], invalidMode as SchedulerOptions), /failureMode/);
    validate([], { concurrency: Infinity, failureMode: 'continue-on-error' });
  });

  it('validates each retry field independently', () => {
    for (const maxRetries of [-1, 0.5, Infinity, NaN]) {
      assert.throws(() => validate([{ ...task('a'), retry: { maxRetries } }]), /retry.maxRetries/);
    }
    for (const delayMs of [-1, Infinity, NaN]) {
      assert.throws(() => validate([{ ...task('a'), retry: { maxRetries: 1, delayMs } }]), /retry.delayMs/);
    }
    validate([{ ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
  });

  it('validates before dispatch even when already aborted', async () => {
    let calls = 0;
    const tasks = [{ id: 'ready', run: () => ++calls }, task('child', 'missing')];
    for (const signal of [undefined, AbortSignal.abort()]) {
      await assert.rejects(new Scheduler(tasks, { signal }).run(), ValidationError);
    }
    assert.equal(calls, 0);
  });
});

describe('Topological ordering', () => {
  it('compares newly ready tasks with all other ready IDs using JS string order', () => {
    const tasks = [
      task('a'), task('2'), task('A', '10', '10'), task('10'), task('0', 'A', '2'), task('Z'),
    ];
    const expected = ['10', '2', 'A', '0', 'Z', 'a'];
    assert.deepEqual(topologicalOrder(tasks), expected);
    assert.deepEqual(topologicalOrder(tasks.reverse()), expected);
    assert.deepEqual(topologicalOrder([]), []);
  });
});
