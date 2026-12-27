import type { TaskDefinition } from './types.ts';

export class TaskGraph {
  readonly dependentsById = new Map<string, string[]>();
  private readonly pendingCountById = new Map<string, number>();
  private readonly readyIds: string[] = [];

  constructor(tasks: readonly TaskDefinition[]) {
    for (const { id } of tasks) {
      this.dependentsById.set(id, []);
    }

    for (const { id, deps = [] } of tasks) {
      this.pendingCountById.set(id, deps.length);
      for (const depId of deps) {
        this.dependentsById.get(depId)!.push(id);
      }
      if (deps.length === 0) {
        this.enqueueTask(id);
      }
    }
  }

  releaseDependents(id: string): void {
    for (const dependentId of this.dependentsById.get(id)!) {
      const remaining = this.pendingCountById.get(dependentId)! - 1;
      this.pendingCountById.set(dependentId, remaining);
      if (remaining === 0) {
        this.enqueueTask(dependentId);
      }
    }
  }

  // A min-heap keeps newly released tasks ordered with those already waiting.
  takeReady(): string | undefined {
    const heap = this.readyIds;
    const first = heap[0];
    const last = heap.pop();
    if (last === undefined || heap.length === 0) {
      return first;
    }

    let index = 0;
    while (index * 2 + 1 < heap.length) {
      let child = index * 2 + 1;
      if (child + 1 < heap.length && heap[child + 1]! < heap[child]!) {
        child++;
      }
      if (last <= heap[child]!) {
        break;
      }
      heap[index] = heap[child]!;
      index = child;
    }
    heap[index] = last;
    return first;
  }

  private enqueueTask(id: string): void {
    const heap = this.readyIds;
    let index = heap.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (heap[parent]! <= id) {
        break;
      }
      heap[index] = heap[parent]!;
      index = parent;
    }
    heap[index] = id;
  }
}
