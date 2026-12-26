import type { TaskResult } from './types.ts';

export class DependencyOutputs implements ReadonlyMap<string, unknown> {
  readonly #outputs = new Map<string, unknown>();

  constructor(dependencies: readonly string[], results: ReadonlyMap<string, TaskResult>) {
    for (const id of dependencies) {
      const result = results.get(id);
      if (result?.status === 'succeeded') {
        this.#outputs.set(id, result.output);
      }
    }
    Object.freeze(this);
  }

  get size() {
    return this.#outputs.size;
  }

  get(id: string) {
    return this.#outputs.get(id);
  }

  has(id: string) {
    return this.#outputs.has(id);
  }

  keys() {
    return this.#outputs.keys();
  }

  values() {
    return this.#outputs.values();
  }

  entries() {
    return this.#outputs.entries();
  }

  [Symbol.iterator]() {
    return this.entries();
  }

  forEach(callback: (output: unknown, id: string, map: this) => void, thisArg?: unknown) {
    for (const [id, output] of this) {
      callback.call(thisArg, output, id, this);
    }
  }
}
