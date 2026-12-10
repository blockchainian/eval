import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DagScheduler,
  SchedulerError,
  DuplicateTaskError,
  UnknownDependencyError,
  CycleDetectedError,
  InvalidConfigError,
  validateGraph,
  topologicalSort,
  type RunEvent,
  type TaskDefinition,
} from '../src/index.ts';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

test('hidden: error hierarchy and names', () => {
  const e1 = new DuplicateTaskError('a');
  assert.ok(e1 instanceof SchedulerError && e1 instanceof Error);
  assert.equal(e1.name, 'DuplicateTaskError');
  assert.equal(e1.taskId, 'a');

  const e2 = new UnknownDependencyError('b', 'missing');
  assert.ok(e2 instanceof SchedulerError);
  assert.equal(e2.name, 'UnknownDependencyError');
  assert.equal(e2.taskId, 'b');
  assert.equal(e2.dependencyId, 'missing');

  const e3 = new CycleDetectedError(['a', 'b', 'a']);
  assert.ok(e3 instanceof SchedulerError);
  assert.equal(e3.name, 'CycleDetectedError');
  assert.deepEqual(e3.cycle, ['a', 'b', 'a']);

  const e4 = new InvalidConfigError('concurrency', 'bad');
  assert.ok(e4 instanceof SchedulerError);
  assert.equal(e4.name, 'InvalidConfigError');
  assert.equal(e4.field, 'concurrency');
});

test('hidden: config validation', () => {
  for (const bad of [0, -1, 1.5, Number.NaN, -Infinity]) {
    assert.throws(
      () => new DagScheduler({ concurrency: bad }),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'concurrency',
    );
  }
  assert.throws(
    () => new DagScheduler({ failureMode: 'invalid' as never }),
    (err: unknown) => err instanceof InvalidConfigError && err.field === 'failureMode',
  );
  const s = new DagScheduler();
  assert.throws(
    () => s.addTask({ id: '   ', run: () => 1 }),
    (err: unknown) => err instanceof InvalidConfigError && err.field === 'id',
  );
  assert.throws(
    () => s.addTask({ id: 'a', retry: { maxRetries: -1 }, run: () => 1 }),
    (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
  );
  assert.throws(
    () => s.addTask({ id: 'a', retry: { maxRetries: 1.5 }, run: () => 1 }),
    (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
  );
  assert.throws(
    () => s.addTask({ id: 'a', retry: { maxRetries: 1, delayMs: -5 }, run: () => 1 }),
    (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
  );
  assert.throws(
    () => s.addTask({ id: 'a', retry: { maxRetries: 1, delayMs: Infinity }, run: () => 1 }),
    (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
  );
});

test('hidden: graph validation and cycle reporting', () => {
  // Self-loop
  assert.throws(
    () => validateGraph([{ id: 'self', deps: ['self'], run: () => 1 }]),
    (err: unknown) =>
      err instanceof CycleDetectedError &&
      err.cycle.length === 2 &&
      err.cycle[0] === 'self' &&
      err.cycle[1] === 'self',
  );

  // 3-node cycle with non-cycle prefix
  const tasks: TaskDefinition[] = [
    { id: 'root', run: () => 0 },
    { id: 'a', deps: ['root', 'c'], run: () => 1 },
    { id: 'b', deps: ['a'], run: () => 2 },
    { id: 'c', deps: ['b'], run: () => 3 },
  ];
  assert.throws(
    () => validateGraph(tasks),
    (err: unknown) => {
      if (!(err instanceof CycleDetectedError)) return false;
      const c = err.cycle;
      return c.length === 4 && c[0] === c[c.length - 1] && new Set(c).size === 3 && !c.includes('root');
    },
  );
});

test('hidden: topologicalSort deterministic lexicographical tie-breaking', () => {
  const tasks: TaskDefinition[] = [
    { id: 'd', deps: ['b'], run: () => 1 },
    { id: 'c', deps: ['a'], run: () => 1 },
    { id: 'b', run: () => 1 },
    { id: 'a', run: () => 1 },
    { id: 'e', deps: ['a', 'b'], run: () => 1 },
  ];
  // Initially ready: a, b -> pick a -> ready: b, c -> pick b -> ready: c, d, e -> pick c -> d -> e
  assert.deepEqual(topologicalSort(tasks), ['a', 'b', 'c', 'd', 'e']);
});

test('hidden: duplicate deps deduplicated and ctx.results only contains direct deps', async () => {
  const s = new DagScheduler();
  let cKeys: string[] = [];
  s.addTask({ id: 'a', run: () => 'valA' })
    .addTask({ id: 'unrelated', run: () => 'valU' })
    .addTask({ id: 'b', deps: ['a', 'a'], run: (ctx) => `${ctx.results.get('a')}-B` })
    .addTask({
      id: 'c',
      deps: ['b'],
      run: (ctx) => {
        cKeys = [...ctx.results.keys()];
        return `${ctx.results.get('b')}-C`;
      },
    });
  const summary = await s.run();
  assert.equal(summary.succeeded, true);
  assert.deepEqual(cKeys, ['b']);
  assert.equal(summary.results.get('c')?.value, 'valA-B-C');
});

test('hidden: concurrency slot occupied during retry delay + lexicographical dispatch', async () => {
  const started: string[] = [];
  let active = 0;
  let peak = 0;

  const s = new DagScheduler({ concurrency: 1 });
  s.addTask({
    id: 'b',
    run: async () => {
      started.push('b');
      active++;
      peak = Math.max(peak, active);
      await sleep(10);
      active--;
      return 'B';
    },
  }).addTask({
    id: 'a',
    retry: { maxRetries: 1, delayMs: 40 },
    run: async (ctx) => {
      started.push(`a:${ctx.attempt}`);
      active++;
      peak = Math.max(peak, active);
      try {
        if (ctx.attempt === 1) throw new Error('boom');
        return 'A';
      } finally {
        active--;
      }
    },
  });

  const summary = await s.run();
  assert.equal(summary.succeeded, true);
  assert.equal(peak, 1);
  // Because 'a' holds its concurrency=1 slot during retry delay, 'b' must NOT start between a:1 and a:2
  assert.deepEqual(started, ['a:1', 'a:2', 'b']);
});

test('hidden: fail-fast aborts in-flight, resolves vs rejects after abort, cancels pending', async () => {
  const events: RunEvent[] = [];
  const s = new DagScheduler({ concurrency: 3, failureMode: 'fail-fast' });
  const unsub = s.onEvent((e) => events.push(e));

  s.addTask({
    id: 'a-fail',
    run: async () => {
      await sleep(15);
      throw new Error('fail-a');
    },
  })
    .addTask({
      id: 'b-abortable',
      run: async (ctx) => {
        await new Promise<void>((_, reject) => {
          ctx.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
        });
      },
    })
    .addTask({
      id: 'c-finishes-anyway',
      run: async () => {
        await sleep(35);
        return 'done-c';
      },
    })
    .addTask({
      id: 'd-pending',
      deps: ['c-finishes-anyway'],
      run: () => 'never',
    });

  const summary = await s.run();
  unsub();
  unsub(); // idempotent

  assert.equal(summary.succeeded, false);
  assert.equal(summary.results.get('a-fail')?.status, 'failed');
  assert.equal(summary.results.get('b-abortable')?.status, 'cancelled');
  assert.equal(summary.results.get('c-finishes-anyway')?.status, 'succeeded');
  assert.equal(summary.results.get('c-finishes-anyway')?.value, 'done-c');
  assert.equal(summary.results.get('d-pending')?.status, 'cancelled');
  assert.equal(summary.results.get('d-pending')?.attempts, 0);

  // order contains only succeeded/failed
  assert.deepEqual(summary.order, ['a-fail', 'c-finishes-anyway']);

  // Every task emits task:complete exactly once
  const completes = events.filter((e) => e.type === 'task:complete');
  assert.equal(completes.length, 4);
});

test('hidden: continue-on-error skips transitive dependents while independent branch succeeds', async () => {
  const s = new DagScheduler({ failureMode: 'continue-on-error' });
  s.addTask({ id: 'bad', run: () => { throw new Error('x'); } })
    .addTask({ id: 'dep1', deps: ['bad'], run: () => 1 })
    .addTask({ id: 'dep2', deps: ['dep1'], run: () => 2 })
    .addTask({ id: 'good', run: () => 'ok' })
    .addTask({ id: 'mixed', deps: ['good', 'bad'], run: () => 3 });

  const summary = await s.run();
  assert.equal(summary.succeeded, false);
  assert.equal(summary.results.get('bad')?.status, 'failed');
  assert.equal(summary.results.get('dep1')?.status, 'skipped');
  assert.equal(summary.results.get('dep2')?.status, 'skipped');
  assert.equal(summary.results.get('mixed')?.status, 'skipped');
  assert.equal(summary.results.get('good')?.status, 'succeeded');
  assert.equal(summary.results.get('good')?.value, 'ok');
});

test('hidden: pre-aborted signal and abort during retry delay + reusable run()', async () => {
  const ac = new AbortController();
  ac.abort();

  const events: RunEvent[] = [];
  const s = new DagScheduler();
  s.onEvent((e) => events.push(e));
  let ran = 0;
  s.addTask({ id: 'a', run: () => { ran++; return 1; } });

  const sum1 = await s.run(ac.signal);
  assert.equal(ran, 0);
  assert.equal(sum1.succeeded, false);
  assert.equal(sum1.results.get('a')?.status, 'cancelled');
  assert.equal(sum1.results.get('a')?.attempts, 0);
  assert.equal(events.filter((e) => e.type === 'task:complete').length, 1);

  // Second run without abort succeeds cleanly
  const sum2 = await s.run();
  assert.equal(sum2.succeeded, true);
  assert.equal(sum2.results.get('a')?.value, 1);
  assert.equal(ran, 1);

  // Abort during retry delay
  const ac2 = new AbortController();
  const s2 = new DagScheduler();
  let attempts = 0;
  s2.addTask({
    id: 'r',
    retry: { maxRetries: 3, delayMs: 5000 },
    run: () => {
      attempts++;
      setTimeout(() => ac2.abort(), 20);
      throw new Error('retry-me');
    },
  });
  const t0 = Date.now();
  const sum3 = await s2.run(ac2.signal);
  const elapsed = Date.now() - t0;
  assert.equal(attempts, 1);
  assert.equal(sum3.results.get('r')?.status, 'cancelled');
  assert.ok(elapsed < 1000, `expected fast abort during retry delay, got ${elapsed}ms`);
});

test('hidden: run() rejects on validation error without running any task', async () => {
  let ran = false;
  const s = new DagScheduler();
  s.addTask({ id: 'a', deps: ['missing'], run: () => { ran = true; } });
  await assert.rejects(() => s.run(), UnknownDependencyError);
  assert.equal(ran, false);
});
