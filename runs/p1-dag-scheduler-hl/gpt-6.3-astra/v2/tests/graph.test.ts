import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, ValidationError, type Task } from '../src/index.ts';

function task(id: string, ...dependencies: string[]): Task {
  return { id, dependencies, run: () => id };
}

describe('Graph validation', () => {
  for (const id of ['', ' \t']) {
    it(`rejects task ID ${JSON.stringify(id)}`, () => {
      const scheduler = new Scheduler([task(id)]);

      assert.throws(() => scheduler.validate(), { code: 'invalid-config', message: /id/i });
    });
  }

  it('identifies the duplicate task', () => {
    const scheduler = new Scheduler([task('first'), task('echo'), task('echo')]);

    assert.throws(() => scheduler.validate(), { code: 'duplicate-id', message: /echo/ });
  });

  it('identifies both ends of a missing dependency before considering cancellation', async () => {
    let invoked = false;
    const scheduler = new Scheduler([
      { id: 'first', run: () => { invoked = true; } },
      task('report', 'missing-source'),
    ]);

    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), (error: unknown) => {
      assert.ok(error instanceof ValidationError);
      assert.equal(error.code, 'unknown-dependency');
      assert.ok(error.message.includes('report'));
      assert.ok(error.message.includes('missing-source'));
      return true;
    });
    assert.equal(invoked, false);
  });

  it('reports a self-loop', () => {
    const scheduler = new Scheduler([task('loop', 'loop')]);

    assert.throws(() => scheduler.topologicalOrder(), { code: 'cycle', cycle: ['loop', 'loop'] });
  });

  it('reports only the closed dependency path within a larger graph', async () => {
    const invoked: string[] = [];
    const scheduler = new Scheduler([
      { id: 'independent', run: () => invoked.push('independent') },
      task('downstream', 'x'),
      task('x', 'z'),
      task('y', 'x'),
      task('z', 'y'),
    ]);

    await assert.rejects(scheduler.run(), (error: unknown) => {
      assert.ok(error instanceof ValidationError);
      assert.equal(error.code, 'cycle');
      assert.ok(error.cycle);
      const start = ['x', 'z', 'y'].indexOf(error.cycle[0]!);
      assert.ok(start >= 0);
      assert.deepEqual(error.cycle, ['x', 'z', 'y', 'x', 'z', 'y'].slice(start, start + 4));
      return true;
    });
    assert.deepEqual(invoked, []);
  });
});

describe('Scheduler configuration', () => {
  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects concurrency ${concurrency}`, () => {
      const scheduler = new Scheduler([], { concurrency });

      assert.throws(() => scheduler.validate(), { code: 'invalid-config', message: /concurrency/i });
    });
  }

  it('rejects an unsupported failure mode', () => {
    const scheduler = new Scheduler([], { failureMode: 'ignore' as never });

    assert.throws(() => scheduler.validate(), { code: 'invalid-config', message: /failure.?mode/i });
  });

  for (const retry of [
    { maxRetries: -1 },
    { maxRetries: 0.5 },
    { maxRetries: Infinity },
    { maxRetries: 1, delayMs: -1 },
    { maxRetries: 1, delayMs: NaN },
    { maxRetries: 1, delayMs: Infinity },
  ]) {
    it(`rejects maxRetries=${retry.maxRetries}, delayMs=${retry.delayMs}`, () => {
      const scheduler = new Scheduler([{ ...task('fetch'), retry }]);

      assert.throws(() => scheduler.validate(), { code: 'invalid-config', message: /retr|delay/i });
    });
  }
});

describe('Topological order', () => {
  it('compares newly ready IDs with all pending choices using JS string order', () => {
    const scheduler = new Scheduler([
      task('a'), task('Z'), task('2'), task('10', '2', '2'), task('0', '10'),
    ], { concurrency: Infinity });

    scheduler.validate();
    assert.deepEqual(scheduler.topologicalOrder(), ['2', '10', '0', 'Z', 'a']);
  });
});
