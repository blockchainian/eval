import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { SchedulerEvent, TaskDefinition } from '../src/index.ts';
import { deferred } from './deferred.ts';

describe('graph execution', () => {
  it('succeeds with an empty graph even if either signal is already aborted', async () => {
    const signal = AbortSignal.abort();
    const scheduler = new TaskScheduler([], { signal });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => events.push(event));
    assert.deepEqual(await scheduler.run({ signal }), { success: true, results: new Map(), completionOrder: [] });
    assert.deepEqual(events, []);
  });

  it('exposes only direct dependency outputs on linear, diamond, and fan-out/fan-in graphs', async () => {
    const graphs = [
      [['a', []], ['b', ['a']], ['c', ['b']]],
      [['root', []], ['left', ['root']], ['right', ['root']], ['join', ['left', 'right', 'left']]],
      [['__proto__', []], ['a', ['__proto__']], ['b', ['__proto__']], ['c', ['__proto__']], ['join', ['a', 'b', 'c']], ['unrelated', []]],
    ] as const;

    for (const graph of graphs) {
      const tasks: TaskDefinition[] = graph.map(([id, dependencies]) => ({
        id, dependencies,
        run: async (context) => {
          assert.equal(context.taskId, id);
          assert.equal(context.attempt, 1);
          assert.equal(context.signal.aborted, false);
          assert.ok(Object.isFrozen(context.dependencyOutputs));
          const expected = [...new Set<string>(dependencies)].sort().map((dep) => [dep, `output ${dep}`]);
          assert.deepEqual(Object.entries(context.dependencyOutputs).sort(), expected);
          return `output ${id}`;
        },
      }));
      const result = await new TaskScheduler(tasks.reverse()).run();
      assert.equal(result.success, true, JSON.stringify([...result.results.values()]));
      for (const [id, dependencies] of graph) {
        assert.deepEqual(result.results.get(id), { taskId: id, status: 'succeeded', attempts: 1, output: `output ${id}` });
        for (const dependency of dependencies) {
          assert.ok(result.completionOrder.indexOf(dependency) < result.completionOrder.indexOf(id));
        }
      }
    }
  });

  it('keeps overlapping and subsequent runs independent with frozen definitions', async () => {
    let invocations = 0;
    const definitions = Object.freeze([
      Object.freeze({ id: 'source', retry: Object.freeze({ maxRetries: 0 }), run: async () => ++invocations }),
      Object.freeze({ id: 'sink', dependencies: Object.freeze(['source']), run: ({ dependencyOutputs }) => dependencyOutputs.source } satisfies TaskDefinition),
    ]);
    const scheduler = new TaskScheduler(definitions);
    const [aborted, first, second] = await Promise.all([
      scheduler.run({ signal: AbortSignal.abort() }), scheduler.run(), scheduler.run(),
    ]);
    assert.deepEqual(aborted.results.get('source'), { taskId: 'source', status: 'cancelled', attempts: 0 });
    const third = await scheduler.run();
    for (const [index, result] of [first, second, third].entries()) {
      assert.equal(result.success, true);
      assert.deepEqual(result.completionOrder, ['source', 'sink']);
      assert.deepEqual(result.results.get('sink'), { taskId: 'sink', status: 'succeeded', attempts: 1, output: index + 1 });
    }
  });
});

describe('dispatch', () => {
  it('starts all ready tasks by default and waits for promise-like outputs', async () => {
    const release = deferred();
    const starts: string[] = [];
    const roots = ['c', 'a', 'b'].map((id): TaskDefinition => ({
      id,
      run: () => {
        starts.push(id);
        return { then: (resolve: () => void) => { void release.promise.then(() => resolve()); } };
      },
    }));
    const scheduler = new TaskScheduler([
      ...roots,
      { id: 'sink', dependencies: ['a', 'b', 'c'], run: ({ dependencyOutputs }) => {
        starts.push('sink');
        return Object.entries(dependencyOutputs);
      } },
    ]);

    const run = scheduler.run();
    assert.deepEqual(starts, ['a', 'b', 'c']);
    release.resolve();
    const result = await run;
    assert.equal(result.success, true);
    assert.deepEqual(starts, ['a', 'b', 'c', 'sink']);
    assert.deepEqual(result.results.get('sink'), {
      taskId: 'sink', status: 'succeeded', attempts: 1, output: [['a', undefined], ['b', undefined], ['c', undefined]],
    });
  });

  it('uses available slots with lexical tie-breaking and records actual completion order', async () => {
    const gates = new Map(['A', 'B', 'C', 'a', 'z'].map((id) => [id, deferred()]));
    const started = new Map([...gates.keys()].map((id) => [id, deferred()]));
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const tasks = ['z', 'a', 'C', 'B', 'A'].map((id): TaskDefinition => ({
      id, dependencies: id === 'a' ? ['A'] : [],
      run: async () => {
        starts.push(id);
        peak = Math.max(peak, ++active);
        started.get(id)!.resolve();
        await gates.get(id)!.promise;
        active--;
      },
    }));

    const run = new TaskScheduler(tasks, { concurrency: 2 }).run();
    assert.deepEqual(starts, ['A', 'B']);
    gates.get('A')!.resolve();
    await started.get('C')!.promise;
    assert.deepEqual(starts, ['A', 'B', 'C']);
    gates.get('C')!.resolve();
    await started.get('a')!.promise;
    gates.get('a')!.resolve();
    await started.get('z')!.promise;
    gates.get('z')!.resolve();
    gates.get('B')!.resolve();

    assert.equal(peak, 2);
    assert.deepEqual(starts, ['A', 'B', 'C', 'a', 'z']);
    assert.deepEqual((await run).completionOrder, ['A', 'C', 'a', 'z', 'B']);
  });
});

