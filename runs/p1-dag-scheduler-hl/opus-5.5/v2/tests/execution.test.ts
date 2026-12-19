import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { TaskContext, TaskDefinition } from '../src/index.ts';
import { createDeferred, deepFreeze, flush, sleep, statuses, track } from './helpers.ts';

type Graph = Record<string, readonly string[]>;

/** Each task returns its own ID and records the dependency outputs it received. */
function buildEchoGraph(graph: Graph): { tasks: TaskDefinition[]; received: Map<string, Array<[string, unknown]>> } {
  const received = new Map<string, Array<[string, unknown]>>();
  const tasks = Object.entries(graph).map(([id, dependsOn]) => ({
    id,
    dependsOn,
    run: async (context: TaskContext) => {
      received.set(id, [...context.dependencyOutputs.entries()]);
      await sleep(1);
      return `out:${id}`;
    },
  }));
  return { tasks, received };
}

describe('execution', () => {
  it('runs an empty graph to an empty successful summary', async () => {
    const summary = await new Scheduler([]).run();

    assert.equal(summary.success, true);
    assert.equal(summary.tasks.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  describe('dependency outputs are limited to direct dependencies', () => {
    const cases: ReadonlyArray<{
      readonly name: string;
      readonly graph: Graph;
      readonly order: readonly string[];
      readonly inputs: Record<string, readonly string[]>;
    }> = [
      {
        name: 'linear chain',
        graph: { c: ['b'], b: ['a'], a: [] },
        order: ['a', 'b', 'c'],
        inputs: { a: [], b: ['a'], c: ['b'] },
      },
      {
        name: 'diamond',
        graph: { d: ['c', 'b'], c: ['a'], b: ['a'], a: [] },
        order: ['a', 'b', 'c', 'd'],
        inputs: { a: [], b: ['a'], c: ['a'], d: ['b', 'c'] },
      },
      {
        name: 'fan-out / fan-in with an unrelated task',
        graph: { sink: ['x3', 'x1', 'x2'], x1: ['root'], x2: ['root'], x3: ['root'], root: [], lone: [] },
        order: ['lone', 'root', 'x1', 'x2', 'x3', 'sink'],
        inputs: { root: [], lone: [], x1: ['root'], x2: ['root'], x3: ['root'], sink: ['x1', 'x2', 'x3'] },
      },
      {
        name: 'repeated dependency IDs count once',
        graph: { b: ['a', 'a', 'a'], a: [] },
        order: ['a', 'b'],
        inputs: { a: [], b: ['a'] },
      },
    ];

    for (const { name, graph, order, inputs } of cases) {
      it(name, async () => {
        const { tasks, received } = buildEchoGraph(graph);

        const summary = await new Scheduler(tasks).run();

        assert.equal(summary.success, true);
        assert.deepEqual([...summary.tasks.keys()], order);
        assert.equal(summary.completionOrder.length, order.length);
        for (const [id, deps] of Object.entries(inputs)) {
          const sorted = [...(received.get(id) ?? [])].sort(([left], [right]) => (left < right ? -1 : 1));
          assert.deepEqual(
            sorted,
            deps.map((dep) => [dep, `out:${dep}`]),
            `inputs of ${id}`,
          );
          assert.deepEqual(summary.tasks.get(id), { taskId: id, status: 'succeeded', attempts: 1, output: `out:${id}` });
        }
      });
    }
  });

  it('passes the task ID, attempt number and an unaborted signal', async () => {
    const contexts: TaskContext[] = [];
    const tasks: TaskDefinition[] = ['a', 'b'].map((id) => ({
      id,
      run: (context: TaskContext) => {
        contexts.push(context);
      },
    }));

    await new Scheduler(tasks).run();

    assert.deepEqual(
      contexts.map((context) => [context.taskId, context.attempt, context.signal instanceof AbortSignal, context.signal.aborted]),
      [
        ['a', 1, true, false],
        ['b', 1, true, false],
      ],
    );
  });

  it('accepts synchronous and asynchronous task functions and keeps undefined outputs', async () => {
    const tasks: TaskDefinition[] = [
      { id: 'sync', run: () => 1 },
      { id: 'async', run: async () => 2 },
      { id: 'void', run: () => undefined },
      { id: 'thenable', run: () => Promise.resolve(3) },
    ];

    const summary = await new Scheduler(tasks).run();

    assert.deepEqual(
      [...summary.tasks.values()].map((outcome) => [outcome.taskId, outcome.output]),
      [
        ['async', 2],
        ['sync', 1],
        ['thenable', 3],
        ['void', undefined],
      ],
    );
    assert.equal(summary.success, true);
  });

  it('starts a task only after all of its dependencies succeed', async () => {
    const gates = { a: createDeferred(), b: createDeferred() };
    const started: string[] = [];
    const tasks: TaskDefinition[] = [
      { id: 'a', run: async () => { started.push('a'); await gates.a.promise; } },
      { id: 'b', run: async () => { started.push('b'); await gates.b.promise; } },
      { id: 'c', dependsOn: ['a', 'b'], run: () => { started.push('c'); } },
    ];
    const run = track(new Scheduler(tasks).run());

    await flush();
    assert.deepEqual(started, ['a', 'b']);

    gates.b.resolve();
    await flush();
    assert.deepEqual(started, ['a', 'b']);

    gates.a.resolve();
    const summary = await run.promise;
    assert.deepEqual(started, ['a', 'b', 'c']);
    assert.deepEqual(summary.completionOrder, ['b', 'a', 'c']);
  });

  it('keys outcomes in topological order and completions in chronological order', async () => {
    const gates = { a: createDeferred(), b: createDeferred() };
    const tasks: TaskDefinition[] = [
      { id: 'b', run: () => gates.b.promise },
      { id: 'a', run: () => gates.a.promise },
    ];
    const run = new Scheduler(tasks).run();

    await flush();
    gates.b.resolve();
    await flush();
    gates.a.resolve();
    const summary = await run;

    assert.deepEqual(statuses(summary), [
      ['a', 'succeeded', 1],
      ['b', 'succeeded', 1],
    ]);
    assert.deepEqual(summary.completionOrder, ['b', 'a']);
  });

  it('runs frozen task definitions', async () => {
    const tasks = deepFreeze(buildEchoGraph({ b: ['a'], a: [] }).tasks);

    const summary = await new Scheduler(tasks).run();

    assert.equal(summary.success, true);
  });
});
