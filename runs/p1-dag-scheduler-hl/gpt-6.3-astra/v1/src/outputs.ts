import type { TaskResult } from './types.ts';

export function collectOutputs(
  dependencies: readonly string[],
  results: ReadonlyMap<string, TaskResult>,
): ReadonlyMap<string, unknown> {
  const values = new Map<string, unknown>();
  for (const id of dependencies) {
    const result = results.get(id);
    if (result?.status !== 'succeeded') {
      throw new Error(`Dependency "${id}" has not succeeded`);
    }

    values.set(id, result.output);
  }

  const view: ReadonlyMap<string, unknown> = {
    size: values.size,
    get: values.get.bind(values),
    has: values.has.bind(values),
    keys: values.keys.bind(values),
    values: values.values.bind(values),
    entries: values.entries.bind(values),
    [Symbol.iterator]: values[Symbol.iterator].bind(values),
    forEach(callback, thisArg) {
      for (const [key, value] of values) {
        callback.call(thisArg, value, key, view);
      }
    },
  };
  return Object.freeze(view);
}
