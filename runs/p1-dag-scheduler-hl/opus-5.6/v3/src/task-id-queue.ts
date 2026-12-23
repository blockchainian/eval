/** Priority queue that yields the lexicographically smallest task ID first. */
export class TaskIdQueue {
  /** Binary min-heap: each ID is no greater than those at 2i + 1 and 2i + 2. */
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
    const displacedId = heap.pop();
    if (displacedId === undefined || heap.length === 0) {
      return smallestId;
    }

    // Move smaller children up until the displaced last ID fits.
    let index = 0;
    while (true) {
      let childIndex = 2 * index + 1;
      if (childIndex >= heap.length) {
        break;
      }
      const rightIndex = childIndex + 1;
      if (rightIndex < heap.length && heap[rightIndex]! < heap[childIndex]!) {
        childIndex = rightIndex;
      }
      if (displacedId <= heap[childIndex]!) {
        break;
      }
      heap[index] = heap[childIndex]!;
      index = childIndex;
    }
    heap[index] = displacedId;

    return smallestId;
  }

  clear(): void {
    this.#heap.length = 0;
  }
}
