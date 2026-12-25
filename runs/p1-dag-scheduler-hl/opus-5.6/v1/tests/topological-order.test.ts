import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import { createChain } from './support.ts';

const run = (): void => {};

describe('topological order', () => {
  it('is empty for an empty graph', () => {
    const scheduler = new DagScheduler([]);

    assert.deepEqual(scheduler.getTopologicalOrder(), []);
  });

  it('breaks ties by standard string comparison', () => {
    const tasks = ['b', 'a', 'B', '2', '10'].map((id) => ({ id, run }));

    const order = new DagScheduler(tasks).getTopologicalOrder();

    assert.deepEqual(order, ['10', '2', 'B', 'a', 'b']);
  });

  it('sorts many independent tasks', () => {
    const ids = Array.from({ length: 101 }, (_, index) => String((index * 37) % 101));

    const order = new DagScheduler(ids.map((id) => ({ id, run }))).getTopologicalOrder();

    assert.deepEqual(order, [...ids].sort());
  });

  it('considers a task only once its dependencies are placed', () => {
    const tasks = [
      { id: 'a', dependencies: ['y'], run },
      { id: 'z', run },
      { id: 'y', run },
      { id: 'b', dependencies: ['a', 'z'], run },
    ];

    const order = new DagScheduler(tasks).getTopologicalOrder();

    assert.deepEqual(order, ['y', 'a', 'z', 'b']);
  });

  it('returns an independent copy', () => {
    const scheduler = new DagScheduler([{ id: 'a', run }]);

    scheduler.getTopologicalOrder().push('b');

    assert.deepEqual(scheduler.getTopologicalOrder(), ['a']);
  });

  it('orders a 20,000-task chain', () => {
    const chain = createChain(20_000);

    const order = new DagScheduler([...chain].reverse()).getTopologicalOrder();

    assert.deepEqual(order, chain.map(({ id }) => id));
  });
});
