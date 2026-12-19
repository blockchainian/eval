import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GraphValidationError, TaskScheduler, validateGraph } from '../src/index.ts';
import type { FailureMode, RetryPolicy, Task } from '../src/index.ts';

const task = (id: string, ...dependencies: string[]): Task => ({
  id, dependencies, run: () => id,
});

describe('graph validation', () => {
  it('rejects empty and whitespace-only task IDs', () => {
    for (const id of ['', ' \n\t', '\u00a0']) {
      assert.throws(() => validateGraph([task(id)]), {
        code: 'invalid-configuration', message: /task ID/,
      });
    }
  });

  it('identifies the duplicate ID and both ends of an unknown dependency', () => {
    assert.throws(() => validateGraph([task('same'), task('same')]), {
      code: 'duplicate-task', message: /"same"/,
    });
    assert.throws(() => validateGraph([task('child', 'missing')]), {
      code: 'unknown-dependency', message: /"child".*"missing"/,
    });
  });

  it('reports a closed dependency path for self-loops and multi-node cycles', () => {
    assert.throws(() => validateGraph([task('self', 'self')]), {
      code: 'cycle', cycle: ['self', 'self'],
    });

    const tasks = [task('0-follower', 'a'), task('c', 'a'), task('a', 'ok', 'b'),
      task('b', 'c'), task('ok')];
    assert.throws(() => validateGraph(tasks), (error: unknown) => {
      assert.ok(error instanceof GraphValidationError);
      assert.equal(error.code, 'cycle');
      assert.deepEqual(error.cycle, ['a', 'b', 'c', 'a']);
      assert.ok(error.message.includes('["a","b","c","a"]'));
      return true;
    });
  });

  it('rejects invalid concurrency and failure modes', () => {
    for (const concurrency of [0, -1, -Infinity, NaN, 1.5]) {
      assert.throws(() => validateGraph([], { concurrency }), {
        code: 'invalid-configuration', message: /concurrency/,
      });
    }
    assert.throws(() => validateGraph([], { failureMode: 'ignore' as FailureMode }), {
      code: 'invalid-configuration', message: /failure mode/,
    });
  });

  it('identifies invalid retry counts and delays', () => {
    for (const maxRetries of [undefined, NaN, Infinity, -1, 0.1]) {
      const retry = { maxRetries } as RetryPolicy;
      assert.throws(() => validateGraph([{ ...task('work'), retry }]), {
        code: 'invalid-configuration', message: /retry policy maxRetries.*"work"/,
      });
    }
    for (const delayMs of [NaN, Infinity, -1]) {
      assert.throws(() => validateGraph([{ ...task('work'), retry: { maxRetries: 1, delayMs } }]), {
        code: 'invalid-configuration', message: /retry policy delayMs.*"work"/,
      });
    }
    assert.deepEqual(validateGraph([
      { ...task('work'), retry: { maxRetries: 0, delayMs: 0.25 } },
    ], { concurrency: Infinity }), ['work']);
  });

  it('validates the whole graph before any task or lifecycle notification, even when aborted', async () => {
    let invocations = 0;
    const scheduler = new TaskScheduler([
      { id: 'can-run', run: () => { invocations++; } },
      task('invalid', 'missing'),
    ], { signal: AbortSignal.abort() });
    const events: unknown[] = [];
    scheduler.subscribe((event) => events.push(event));
    await assert.rejects(scheduler.run(), { code: 'unknown-dependency' });
    assert.equal(invocations, 0);
    assert.deepEqual(events, []);
  });
});

describe('topological order', () => {
  it('uses JavaScript string comparison on the full ready set at every step', () => {
    const tasks = [task('z'), task('é'), task('a', 'B', 'B'), task('B'), task('A', 'a')];
    const expected = ['B', 'a', 'A', 'z', 'é'];
    assert.deepEqual(validateGraph(tasks), expected);
    assert.deepEqual(validateGraph([...tasks].reverse()), expected);
  });
});
