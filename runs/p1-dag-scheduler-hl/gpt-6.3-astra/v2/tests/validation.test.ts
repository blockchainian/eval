import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, ValidationError } from '../src/index.ts';

function task(id: string, ...dependencies: string[]) {
  return { id, dependencies, run: () => id };
}

function checkError(code: ValidationError['code'], ...details: RegExp[]) {
  return (error: unknown) => {
    assert.ok(error instanceof ValidationError);
    assert.equal(error.code, code);
    for (const detail of details) {
      assert.ok(detail.test(error.message), error.message);
    }
    return true;
  };
}

describe('Scheduler validation', () => {
  describe('configuration', () => {
    it('rejects empty and whitespace-only identifiers', () => {
      for (const id of ['', ' ', '\t\n']) {
        assert.throws(() => new Scheduler([task(id)]).validate(),
          checkError('INVALID_CONFIG', /id/i));
      }
    });

    it('requires positive integer concurrency or Infinity', () => {
      for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
        assert.throws(() => new Scheduler([], { concurrency }).validate(),
          checkError('INVALID_CONFIG', /concurrency/i));
      }
      for (const concurrency of [1, 2, Infinity]) {
        new Scheduler([], { concurrency }).validate();
      }
    });

    it('identifies an invalid failure mode', () => {
      const scheduler = new Scheduler([], { failureMode: 'ignore' as never });
      assert.throws(() => scheduler.validate(), checkError('INVALID_CONFIG', /failure.?mode/i));
    });

    it('requires a finite nonnegative integer retry count', () => {
      for (const maxRetries of [-1, 0.5, NaN, Infinity, -Infinity]) {
        const scheduler = new Scheduler([{ ...task('job'), retry: { maxRetries } }]);
        assert.throws(() => scheduler.validate(), checkError('INVALID_CONFIG', /retr/i));
      }
    });

    it('allows fractional delays but rejects negative and nonfinite delays', () => {
      for (const delayMs of [-1, NaN, Infinity, -Infinity]) {
        const scheduler = new Scheduler([{ ...task('job'), retry: { maxRetries: 1, delayMs } }]);
        assert.throws(() => scheduler.validate(), checkError('INVALID_CONFIG', /delay/i));
      }
      new Scheduler([{ ...task('job'), retry: { maxRetries: 0, delayMs: 0.5 } }]).validate();
    });
  });

  describe('graph structure', () => {
    it('names the duplicate task', () => {
      const scheduler = new Scheduler([task('first'), task('repeat'), task('repeat')]);
      assert.throws(() => scheduler.validate(), checkError('DUPLICATE_ID', /repeat/));
    });

    it('names both ends of an unknown dependency', () => {
      const scheduler = new Scheduler([task('consumer', 'absent')]);
      assert.throws(() => scheduler.validate(), checkError('UNKNOWN_DEPENDENCY', /consumer/, /absent/));
    });

    it('reports a self-loop as a closed path', () => {
      const scheduler = new Scheduler([task('loop', 'loop')]);
      assert.throws(() => scheduler.validate(), { code: 'CYCLE', cycle: ['loop', 'loop'] });
    });

    it('reports a closed cycle without adjoining acyclic tasks', () => {
      const scheduler = new Scheduler([
        task('after', 'b'), task('b', 'd'), task('d', 'c'), task('c', 'e', 'before'),
        task('e', 'b'), task('before'),
      ]);
      assert.throws(() => scheduler.topologicalOrder(), (error: unknown) => {
        assert.ok(error instanceof ValidationError);
        assert.equal(error.code, 'CYCLE');
        assert.ok(error.cycle);
        const cycle = error.cycle;
        assert.equal(cycle[0], cycle.at(-1));
        const path = cycle.slice(0, -1);
        const start = path.indexOf('b');
        const ordered = [...path.slice(start), ...path.slice(0, start)];
        assert.deepEqual(ordered, ordered[1] === 'd' ? ['b', 'd', 'c', 'e'] : ['b', 'e', 'c', 'd']);
        return true;
      });
    });

    it('rejects invalid graphs before dispatch even when already aborted', async () => {
      let invoked = false;
      const scheduler = new Scheduler([
        { id: 'ready', run: () => { invoked = true; } },
        task('consumer', 'absent'),
      ]);

      for (const signal of [undefined, AbortSignal.abort()]) {
        await assert.rejects(scheduler.run({ signal }), checkError('UNKNOWN_DEPENDENCY', /consumer/, /absent/));
      }
      assert.equal(invoked, false);
    });
  });
});

describe('Topological ordering', () => {
  it('compares newly ready tasks against all remaining roots using JS string order', () => {
    const tasks = [
      task('z'), task('a', 'Z', 'Z'), task('Z'), task('2'), task('10'), task('0', 'a', '2'),
    ];
    for (const input of [tasks, [...tasks].reverse()]) {
      const scheduler = new Scheduler(input);
      scheduler.validate();
      assert.deepEqual(scheduler.topologicalOrder(), ['10', '2', 'Z', 'a', '0', 'z']);
    }
  });
});
