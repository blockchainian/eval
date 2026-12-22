/** Binary min-heap that always yields the lexicographically smallest task ID. */
export class TaskIdQueue {
  readonly #heap: string[] = [];

  get size(): number {
    return this.#heap.length;
  }

  push(taskId: string): void {
    const heap = this.#heap;
    let index = heap.length;
    heap.push(taskId);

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

  popSmallest(): string | undefined {
    const heap = this.#heap;
    const smallestId = heap[0];
    const displacedId = heap.pop();
    if (displacedId === undefined || heap.length === 0) {
      return smallestId;
    }

    // Move the displaced last ID down from the root to its new position.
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
      if (displacedId <= childId) {
        break;
      }
      heap[index] = childId;
      index = childIndex;
    }

    heap[index] = displacedId;
    return smallestId;
  }
}
