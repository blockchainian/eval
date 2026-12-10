import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, ValidationError } from '../src/index.ts';
import type { SchedulerOptions, Task, ValidationIssue } from '../src/index.ts';

function task(id: string, ...dependencies: string[]): Task {
  return { id, dependencies, run: () => undefined };
}

function matches(issue: ValidationIssue): (error: unknown) => boolean {
  return (error) => {
    assert.ok(error instanceof ValidationError);
    assert.deepEqual(error.issue, issue);
    return true;
  };
}

describe('graph validation', () => {
  it('identifies empty and whitespace-only IDs', () => {
    for (const id of ['', ' \t\n']) {
      assert.throws(() => new TaskScheduler([task(id)]).validate(),
        matches({ code: 'invalid-configuration', setting: 'task ID', taskId: id }));
    }
  });

  it('identifies the duplicate task ID', () => {
    assert.throws(() => new TaskScheduler([task('a'), task('a')]).validate(),
      matches({ code: 'duplicate-task', taskId: 'a' }));
  });

  it('identifies the task and its missing dependency', () => {
    assert.throws(() => new TaskScheduler([task('a', 'missing')]).validate(),
      matches({ code: 'unknown-dependency', taskId: 'a', dependencyId: 'missing' }));
  });

  it('reports a self-loop as a closed cycle', () => {
    assert.throws(() => new TaskScheduler([task('a', 'a')]).validate(),
      matches({ code: 'dependency-cycle', cycle: ['a', 'a'] }));
  });

  it('reports an ordered cycle without the path leading to it', () => {
    const scheduler = new TaskScheduler([task('c', 'a'), task('0', 'a'), task('b', 'c'), task('a', 'b')]);
    assert.throws(() => scheduler.validate(),
      matches({ code: 'dependency-cycle', cycle: ['a', 'b', 'c', 'a'] }));
  });

  it('rejects invalid concurrency and failure mode', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new TaskScheduler([], { concurrency }).validate(),
        matches({ code: 'invalid-configuration', setting: 'concurrency' }));
    }

    const options = { failureMode: 'ignore' } as unknown as SchedulerOptions;
    assert.throws(() => new TaskScheduler([], options).validate(),
      matches({ code: 'invalid-configuration', setting: 'failureMode' }));
  });

  it('identifies invalid retry counts and delays', () => {
    for (const maxRetries of [-1, 0.5, NaN, Infinity]) {
      const invalid = { ...task('a'), retry: { maxRetries } };
      assert.throws(() => new TaskScheduler([invalid]).validate(),
        matches({ code: 'invalid-configuration', setting: 'retry.maxRetries', taskId: 'a' }));
    }

    for (const delayMs of [-1, NaN, Infinity]) {
      const invalid = { ...task('a'), retry: { maxRetries: 1, delayMs } };
      assert.throws(() => new TaskScheduler([invalid]).validate(),
        matches({ code: 'invalid-configuration', setting: 'retry.delayMs', taskId: 'a' }));
    }
  });

  it('validates before executing any task, even when pre-aborted', async () => {
    let calls = 0;
    const scheduler = new TaskScheduler([
      { id: 'valid', run: () => calls++ },
      task('invalid', 'unknown'),
    ]);
    const issue = matches({ code: 'unknown-dependency', taskId: 'invalid', dependencyId: 'unknown' });

    await assert.rejects(scheduler.run(), issue);
    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), issue);
    assert.equal(calls, 0);
  });
});

describe('topological order', () => {
  it('chooses the smallest ready ID using standard string comparison', () => {
    const tasks = [task('z'), task('b', 'A', 'A'), task('a'), task('B', 'a'), task('A')];
    const expected = ['A', 'a', 'B', 'b', 'z'];

    assert.deepEqual(new TaskScheduler(tasks).validate(), expected);
    assert.deepEqual(new TaskScheduler([...tasks].reverse()).validate(), expected);
  });
});
