import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Empty Graphs and Reusability', () => {
  it('executes an empty task graph immediately with empty results', async () => {
    const scheduler = new DagScheduler([]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(summary.results, {});
    assert.deepEqual(summary.completionOrder, []);
  });

  it('produces independent sequential runs without mutating original definitions', async () => {
    const bDependencies = ['a', 'a'];
    const taskA: TaskDefinition<number> = {
      id: 'a',
      run: () => {
        runCounter += 1;
        return runCounter * 10;
      }
    };
    const taskB: TaskDefinition<number> = {
      id: 'b',
      dependencies: bDependencies,
      run: ({ dependencies }) => (dependencies.a as number) + 1
    };
    const tasks: TaskDefinition[] = [taskA, taskB];
    let runCounter = 0;

    const scheduler = new DagScheduler(tasks);

    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.equal(first.success, true);
    assert.equal(first.results.a?.value, 10);
    assert.equal(first.results.b?.value, 11);
    assert.equal(first.results.a?.attempts, 1);
    assert.equal(first.results.b?.attempts, 1);

    assert.equal(second.success, true);
    assert.equal(second.results.a?.value, 20);
    assert.equal(second.results.b?.value, 21);
    assert.equal(second.results.a?.attempts, 1);
    assert.equal(second.results.b?.attempts, 1);

    assert.deepEqual(bDependencies, ['a', 'a']);
    assert.equal(tasks.length, 2);
    assert.equal(tasks[0], taskA);
    assert.equal(tasks[1], taskB);
  });

  it('produces independent results when the same scheduler runs concurrently', async () => {
    let sequence = 0;
    const scheduler = new DagScheduler([
      {
        id: 'source',
        run: async () => {
          sequence += 1;
          const value = sequence;
          await wait(20);
          return value;
        }
      },
      {
        id: 'derived',
        dependencies: ['source'],
        run: async ({ dependencies }) => {
          await wait(15);
          return (dependencies.source as number) * 100;
        }
      }
    ]);

    const [first, second] = await Promise.all([scheduler.run(), scheduler.run()]);

    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.notEqual(first.results.source?.value, second.results.source?.value);
    assert.equal(
      first.results.derived?.value,
      (first.results.source?.value as number) * 100
    );
    assert.equal(
      second.results.derived?.value,
      (second.results.source?.value as number) * 100
    );
    assert.deepEqual(first.completionOrder, ['source', 'derived']);
    assert.deepEqual(second.completionOrder, ['source', 'derived']);
  });
});

describe('Dependency Graphs and Outputs', () => {
  it('propagates direct-only dependency outputs along a linear chain', async () => {
    const seenKeys: Record<string, string[]> = {};
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: ({ dependencies, taskId, attempt }) => {
          seenKeys[taskId] = Object.keys(dependencies);
          assert.equal(attempt, 1);
          return 'from-a';
        }
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: ({ dependencies, taskId }) => {
          seenKeys[taskId] = Object.keys(dependencies);
          return `${dependencies.a as string}->b`;
        }
      },
      {
        id: 'c',
        dependencies: ['b'],
        run: ({ dependencies, taskId }) => {
          seenKeys[taskId] = Object.keys(dependencies);
          assert.equal('a' in dependencies, false);
          return `${dependencies.b as string}->c`;
        }
      }
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(seenKeys, {
      a: [],
      b: ['a'],
      c: ['b']
    });
    assert.equal(summary.results.a?.value, 'from-a');
    assert.equal(summary.results.b?.value, 'from-a->b');
    assert.equal(summary.results.c?.value, 'from-a->b->c');
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'c']);
  });

  it('executes a diamond graph once per root and exposes only direct parents to the join task', async () => {
    let rootRuns = 0;
    let joinDependencyKeys: string[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: async () => {
          rootRuns += 1;
          await wait(15);
          return 2;
        }
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: ({ dependencies }) => (dependencies.a as number) + 3
      },
      {
        id: 'c',
        dependencies: ['a'],
        run: async ({ dependencies }) => {
          await wait(15);
          return (dependencies.a as number) * 5;
        }
      },
      {
        id: 'd',
        dependencies: ['b', 'c'],
        run: ({ dependencies }) => {
          joinDependencyKeys = Object.keys(dependencies).sort();
          assert.equal('a' in dependencies, false);
          return (dependencies.b as number) + (dependencies.c as number);
        }
      }
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(rootRuns, 1);
    assert.deepEqual(joinDependencyKeys, ['b', 'c']);
    assert.equal(summary.results.d?.value, 15);
    assert.equal(summary.completionOrder[0], 'a');
    assert.equal(summary.completionOrder[summary.completionOrder.length - 1], 'd');
  });

  it('isolates direct dependencies in fan-out/fan-in graphs and freezes context.dependencies', async () => {
    const observedKeys: Record<string, string[]> = {};
    let mutationThrew = false;

    const scheduler = new DagScheduler([
      {
        id: 'root',
        run: () => 'root-value'
      },
      {
        id: 'branch1',
        dependencies: ['root'],
        run: ({ dependencies, taskId }) => {
          observedKeys[taskId] = Object.keys(dependencies).sort();
          return `${dependencies.root as string}:1`;
        }
      },
      {
        id: 'branch2',
        dependencies: ['root'],
        run: ({ dependencies, taskId }) => {
          observedKeys[taskId] = Object.keys(dependencies).sort();
          return `${dependencies.root as string}:2`;
        }
      },
      {
        id: 'unrelated',
        run: ({ dependencies, taskId }) => {
          observedKeys[taskId] = Object.keys(dependencies).sort();
          return 'side-branch';
        }
      },
      {
        id: 'join',
        dependencies: ['branch1', 'branch2'],
        run: ({ dependencies, taskId }) => {
          observedKeys[taskId] = Object.keys(dependencies).sort();
          assert.equal(Object.isFrozen(dependencies), true);
          assert.equal('root' in dependencies, false);
          assert.equal('unrelated' in dependencies, false);

          try {
            (dependencies as Record<string, unknown>).branch1 = 'mutated';
          } catch (error) {
            if (error instanceof TypeError) {
              mutationThrew = true;
            }
          }

          return `${dependencies.branch1 as string}+${dependencies.branch2 as string}`;
        }
      }
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(mutationThrew, true);
    assert.deepEqual(observedKeys, {
      branch1: ['root'],
      branch2: ['root'],
      unrelated: [],
      join: ['branch1', 'branch2']
    });
    assert.equal(summary.results.join?.value, 'root-value:1+root-value:2');
  });

  it('deduplicates repeated dependency identifiers on a task', async () => {
    let aRuns = 0;
    let receivedKeys: string[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          aRuns += 1;
          return 'ok';
        }
      },
      {
        id: 'b',
        dependencies: ['a', 'a', 'a'],
        run: ({ dependencies }) => {
          receivedKeys = Object.keys(dependencies);
          return `${dependencies.a as string}-done`;
        }
      }
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(aRuns, 1);
    assert.deepEqual(receivedKeys, ['a']);
    assert.equal(summary.results.b?.value, 'ok-done');
    assert.deepEqual(summary.completionOrder, ['a', 'b']);
  });

  it('supports synchronous and asynchronous tasks including undefined outputs', async () => {
    let hasUndefinedKey = false;
    let undefinedValue: unknown = 'sentinel';

    const scheduler = new DagScheduler([
      {
        id: 'sync-undef',
        run: () => undefined
      },
      {
        id: 'async-val',
        run: async () => {
          await wait(15);
          return 42;
        }
      },
      {
        id: 'consumer',
        dependencies: ['sync-undef', 'async-val'],
        run: ({ dependencies }) => {
          hasUndefinedKey = Object.prototype.hasOwnProperty.call(
            dependencies,
            'sync-undef'
          );
          undefinedValue = dependencies['sync-undef'];
          return dependencies['async-val'];
        }
      }
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(hasUndefinedKey, true);
    assert.equal(undefinedValue, undefined);
    assert.equal(summary.results['sync-undef']?.status, 'succeeded');
    assert.equal(summary.results['sync-undef']?.value, undefined);
    assert.equal(summary.results['async-val']?.value, 42);
    assert.equal(summary.results.consumer?.value, 42);
  });

  it('records completionOrder in chronological order of task completion', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'slow',
        run: async () => {
          await wait(45);
          return 'slow';
        }
      },
      {
        id: 'fast',
        run: async () => {
          await wait(10);
          return 'fast';
        }
      },
      {
        id: 'medium',
        run: async () => {
          await wait(25);
          return 'medium';
        }
      }
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['fast', 'medium', 'slow']);
  });
});

describe('Concurrency Limit and Deterministic Dispatch', () => {
  it('enforces a finite concurrency limit across independent tasks', async () => {
    let active = 0;
    let peakActive = 0;

    const tasks: TaskDefinition<string>[] = Array.from({ length: 6 }, (_, index) => ({
      id: `task-${index}`,
      run: async ({ taskId }) => {
        active += 1;

        if (active > peakActive) {
          peakActive = active;
        }

        await wait(20);
        active -= 1;

        return taskId;
      }
    }));

    const scheduler = new DagScheduler(tasks, { concurrency: 2 });

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(active, 0);
    assert.equal(peakActive, 2);
    assert.equal(summary.completionOrder.length, 6);
  });

  it('holds the concurrency slot during retry delays until the task reaches a terminal status', async () => {
    const events: string[] = [];

    const scheduler = new DagScheduler(
      [
        {
          id: 'a-retrying',
          retry: { maxRetries: 1, delayMs: 30 },
          run: ({ attempt }) => {
            events.push(`a-attempt-${attempt}`);

            if (attempt === 1) {
              throw new Error('transient');
            }

            events.push('a-succeeded');
            return 'recovered';
          }
        },
        {
          id: 'b-waiting',
          run: () => {
            events.push('b-started');
            return 'after-a';
          }
        }
      ],
      { concurrency: 1 }
    );

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(events, [
      'a-attempt-1',
      'a-attempt-2',
      'a-succeeded',
      'b-started'
    ]);
    assert.equal(summary.results['a-retrying']?.attempts, 2);
    assert.equal(summary.results['b-waiting']?.attempts, 1);
  });

  it('dispatches ready tasks in standard JS lexicographical ID order at start and after dependencies complete', async () => {
    const startOrder: string[] = [];
    const postRootStartOrder: string[] = [];

    const initialScheduler = new DagScheduler(
      ['2', 'a', '10', 'B', 'b', 'A'].map((id) => ({
        id,
        run: async () => {
          startOrder.push(id);
          await wait(10);
          return id;
        }
      })),
      { concurrency: 2 }
    );

    const initialSummary = await initialScheduler.run();

    assert.equal(initialSummary.success, true);
    assert.deepEqual(startOrder, ['10', '2', 'A', 'B', 'a', 'b']);

    const dependentScheduler = new DagScheduler(
      [
        {
          id: 'root',
          run: () => 'ready'
        },
        ...['a', '2', 'B', '10'].map((id) => ({
          id,
          dependencies: ['root'],
          run: () => {
            postRootStartOrder.push(id);
            return id;
          }
        }))
      ],
      { concurrency: 1 }
    );

    const dependentSummary = await dependentScheduler.run();

    assert.equal(dependentSummary.success, true);
    assert.deepEqual(postRootStartOrder, ['10', '2', 'B', 'a']);
  });
});
