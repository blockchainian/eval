import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GraphValidationError, TaskScheduler, topologicalOrder } from '../src/index.ts';
import type { SchedulerOptions, TaskDefinition, ValidationIssue } from '../src/index.ts';

const task = (id: string, ...dependencies: string[]): TaskDefinition => ({ id, dependencies, run: () => id });

function reports(issue: ValidationIssue, message: RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof GraphValidationError);
    assert.deepEqual(error.issue, issue);
    assert.ok(message.test(error.message));
    return true;
  };
}

describe('graph validation', () => {
  it('identifies invalid IDs, duplicates, and missing dependencies', () => {
    for (const id of ['', ' \t\n ']) {
      assert.throws(() => topologicalOrder([task(id)]), reports(
        { code: 'invalid-configuration', setting: 'task ID', taskId: id }, /task ID/,
      ));
    }
    assert.throws(() => topologicalOrder([task('same'), task('same')]), reports(
      { code: 'duplicate-task', taskId: 'same' }, /Duplicate.*same/,
    ));
    assert.throws(() => topologicalOrder([task('consumer', 'missing')]), reports(
      { code: 'unknown-dependency', taskId: 'consumer', dependencyId: 'missing' }, /consumer.*missing/,
    ));
  });

  it('reports an ordered closed cycle without including the path into it', () => {
    for (const [tasks, cycle] of [
      [[task('a', 'a')], ['a', 'a']],
      [[task('downstream', 'a'), task('a', 'c'), task('b', 'a'), task('c', 'b')], ['a', 'c', 'b', 'a']],
    ] as const) {
      assert.throws(() => topologicalOrder(tasks), reports({ code: 'dependency-cycle', cycle }, /Dependency cycle/));
    }
  });

  it('rejects invalid scheduler and retry settings', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity, '2', null]) {
      assert.throws(() => topologicalOrder([], { concurrency } as SchedulerOptions), /Invalid concurrency/);
    }
    for (const failureMode of ['other', '', null]) {
      assert.throws(() => topologicalOrder([], { failureMode } as SchedulerOptions), /Invalid failureMode/);
    }
    for (const maxRetries of [-1, 0.5, Infinity, NaN, undefined]) {
      assert.throws(() => topologicalOrder([{ ...task('retry'), retry: { maxRetries: maxRetries! } }]), /retry\.maxRetries.*retry/);
    }
    for (const delayMs of [-1, Infinity, NaN, null]) {
      assert.throws(() => topologicalOrder([{ ...task('retry'), retry: { maxRetries: 1, delayMs: delayMs! } }]), /retry\.delayMs.*retry/);
    }
  });

  it('validates the whole graph before acting on pre-existing cancellation', async () => {
    const scheduler = new TaskScheduler([
      { id: 'ready', run: () => assert.fail('Invalid graph invoked a task') },
      task('invalid', 'missing'),
    ], { signal: AbortSignal.abort() });
    const events: unknown[] = [];
    scheduler.subscribe((event) => events.push(event));
    await assert.rejects(scheduler.run(), reports(
      { code: 'unknown-dependency', taskId: 'invalid', dependencyId: 'missing' }, /invalid.*missing/,
    ));
    assert.deepEqual(events, []);
  });
});

describe('topological ordering', () => {
  it('uses JavaScript string order at every tie and ignores repeated edges', () => {
    const tasks = [task('a', 'A', 'A'), task('z'), task('Z'), task('A'), task('ä'), task('join', 'a', 'z')];
    const expected = ['A', 'Z', 'a', 'z', 'join', 'ä'];
    assert.deepEqual(topologicalOrder(tasks), expected);
    assert.deepEqual(topologicalOrder([...tasks].reverse()), expected);
    assert.deepEqual(topologicalOrder([]), []);
  });
});
