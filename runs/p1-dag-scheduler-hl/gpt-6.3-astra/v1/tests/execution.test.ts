import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type Task } from '../src/index.ts';

describe('dependency outputs', () => {
  it('succeeds on an empty graph', async () => {
    assert.deepEqual(await new Scheduler([]).run(), {
      success: true, results: new Map(), completionOrder: [],
    });
  });

  it('passes only the preceding output along a chain, including undefined', async () => {
    const scheduler = new Scheduler([
      { id: 'other', run: () => 1 },
      { id: '__proto__', run: () => undefined },
      { id: 'middle', dependencies: ['__proto__'], run: ({ outputs }) => Object.entries(outputs) },
      { id: 'end', dependencies: ['middle'], run: ({ outputs }) => Object.entries(outputs) },
    ]);

    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('end'), {
      id: 'end', status: 'succeeded', attempts: 1, output: [['middle', [['__proto__', undefined]]]],
    });
  });

  for (const width of [2, 12]) {
    it(`joins ${width} branches once with frozen, deduplicated inputs`, async () => {
      const ids = Array.from({ length: width }, (_, i) => String(i));
      const branches: Task[] = ids.map(id => ({
        id, dependencies: ['root', 'root'],
        run: async ({ outputs, id }) => {
          assert.deepEqual({ ...outputs }, { root: 3 });
          assert.ok(Object.isFrozen(outputs));
          return Number(outputs.root) + Number(id);
        },
      }));
      const starts: string[] = [];
      const scheduler = new Scheduler([
        { id: 'join', dependencies: [...ids, ...ids], run: ({ outputs }) => ({ ...outputs }) },
        ...branches,
        { id: 'root', run: ({ outputs }) => Object.keys(outputs).length + 3 },
      ]);
      scheduler.subscribe(event => {
        if (event.type === 'start') {
          starts.push(event.id);
        }
      });

      const result = await scheduler.run();
      assert.equal(result.success, true);
      assert.deepEqual(starts, ['root', ...[...ids].sort(), 'join']);
      assert.deepEqual(result.results.get('join'), {
        id: 'join', attempts: 1, status: 'succeeded',
        output: Object.fromEntries(ids.map((id, i) => [id, i + 3])),
      });
    });
  }
});

describe('dispatch', () => {
  it('compares newly released IDs with waiting roots at each free slot', async () => {
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const tasks: Task[] = ['z', 'b', 'A', 'a', '0'].map(id => ({
      id, dependencies: id === '0' ? ['A'] : [],
      run: async () => {
        starts.push(id);
        peak = Math.max(peak, ++active);
        await Promise.resolve();
        active--;
      },
    }));

    const summary = await new Scheduler(tasks, { concurrency: 2 }).run();
    assert.equal(peak, 2);
    assert.deepEqual(starts, ['A', 'a', '0', 'b', 'z']);
    assert.deepEqual(summary.completionOrder, starts);
  });

  it('starts all independent tasks by default and records actual completion order', async () => {
    const releases = new Map<string, () => void>();
    const scheduler = new Scheduler(['c', 'a', 'b'].map(id => ({
      id, run: () => new Promise<void>(resolve => releases.set(id, resolve)),
    })));

    const run = scheduler.run();
    assert.deepEqual([...releases.keys()], ['a', 'b', 'c']);
    for (const id of ['c', 'b', 'a']) {
      releases.get(id)!();
    }
    assert.deepEqual((await run).completionOrder, ['c', 'b', 'a']);
  });

  it('isolates overlapping and repeated runs with frozen definitions', async () => {
    const signals = new Set<AbortSignal>();
    const tasks: Task[] = [
      { id: 'a', run: async ({ signal }) => {
        signals.add(signal);
        await Promise.resolve();
        signal.throwIfAborted();
        return signals.size;
      } },
      { id: 'b', dependencies: Object.freeze(['a', 'a']), run: ({ outputs }) => outputs.a },
    ];
    tasks.forEach(task => Object.freeze(task));
    const scheduler = new Scheduler(Object.freeze(tasks));
    const controller = new AbortController();
    const first = scheduler.run({ signal: controller.signal });
    const second = scheduler.run();
    controller.abort();

    assert.equal((await first).results.get('b')?.status, 'cancelled');
    for (const output of [2, 3]) {
      const summary = await (output === 2 ? second : scheduler.run());
      assert.equal(summary.success, true);
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, output });
    }
  });
});
