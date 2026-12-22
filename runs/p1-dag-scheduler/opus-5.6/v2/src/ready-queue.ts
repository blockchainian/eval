/** Binary min-heap of task IDs that always yields the lexicographically smallest ID. */
export class ReadyQueue {
  readonly #heap: string[] = [];

  get size(): number {
    return this.#heap.length;
  }

  push(taskId: string): void {
    const heap = this.#heap;
    let index = heap.length;
    heap.push(taskId);

    // Move larger ancestors down until the new ID fits.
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

    // Move smaller children up until the former last ID fits.
    let index = 0;

    while (true) {
      const leftIndex = index * 2 + 1;
      const rightIndex = leftIndex + 1;

      if (leftIndex >= heap.length) {
        break;
      }

      const hasSmallerRight = rightIndex < heap.length && heap[rightIndex]! < heap[leftIndex]!;
      const childIndex = hasSmallerRight ? rightIndex : leftIndex;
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
