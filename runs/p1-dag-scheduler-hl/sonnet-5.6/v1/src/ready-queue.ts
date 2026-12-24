// Binary min-heap of task IDs under standard JavaScript string comparison.
export class ReadyQueue {
  private readonly heap: string[] = [];

  get size(): number {
    return this.heap.length;
  }

  push(taskId: string): void {
    let index = this.heap.length;
    while (index > 0) {
      const parentIndex = (index - 1) >> 1;
      const parentId = this.heap[parentIndex]!;
      if (parentId <= taskId) {
        break;
      }
      this.heap[index] = parentId;
      index = parentIndex;
    }
    this.heap[index] = taskId;
  }

  pop(): string | undefined {
    const smallestId = this.heap[0];
    const lastId = this.heap.pop();
    if (lastId === undefined || this.heap.length === 0) {
      return smallestId;
    }

    // Sift the former last element down from the root.
    let index = 0;
    while (2 * index + 1 < this.heap.length) {
      let childIndex = 2 * index + 1;
      if (childIndex + 1 < this.heap.length && this.heap[childIndex + 1]! < this.heap[childIndex]!) {
        childIndex += 1;
      }
      if (lastId <= this.heap[childIndex]!) {
        break;
      }
      this.heap[index] = this.heap[childIndex]!;
      index = childIndex;
    }
    this.heap[index] = lastId;
    return smallestId;
  }
}
