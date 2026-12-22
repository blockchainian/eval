/** Min-heap of task ids that always yields the lexicographically smallest one. */
export class ReadyQueue {
  readonly #heap: string[] = [];

  get size(): number {
    return this.#heap.length;
  }

  push(taskId: string): void {
    const heap = this.#heap;
    let index = heap.length;
    heap.push(taskId);

    // Shift larger ancestors down until the new id fits.
    while (index > 0) {
      const parentIndex = (index - 1) >> 1;
      const parentId = heap[parentIndex]!;
      if (parentId <= taskId) {
        break;
      }
      heap[index] = parentId;
      index = parentIndex;
    }
    heap[index] = taskId;
  }

  pop(): string | undefined {
    const heap = this.#heap;
    const smallestId = heap[0];
    const lastId = heap.pop();
    if (lastId === undefined || heap.length === 0) {
      return smallestId;
    }

    // Shift smaller children up until the last id fits.
    let index = 0;
    while (true) {
      let childIndex = 2 * index + 1;
      if (childIndex >= heap.length) {
        break;
      }
      if (childIndex + 1 < heap.length && heap[childIndex + 1]! < heap[childIndex]!) {
        childIndex += 1;
      }

      const childId = heap[childIndex]!;
      if (lastId <= childId) {
        break;
      }
      heap[index] = childId;
      index = childIndex;
    }
    heap[index] = lastId;

    return smallestId;
  }
}
