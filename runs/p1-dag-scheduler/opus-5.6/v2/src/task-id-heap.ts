/** Binary min-heap that yields task IDs in ascending standard string order. */
export class TaskIdHeap {
  private readonly heapIds: string[] = [];

  get size(): number {
    return this.heapIds.length;
  }

  push(taskId: string): void {
    let idx = this.heapIds.length;
    this.heapIds.push(taskId);

    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const parentId = this.heapIds[parentIdx]!;
      if (parentId <= taskId) {
        break;
      }
      this.heapIds[idx] = parentId;
      idx = parentIdx;
    }

    this.heapIds[idx] = taskId;
  }

  pop(): string | undefined {
    const smallestId = this.heapIds[0];
    const lastId = this.heapIds.pop();
    if (lastId !== undefined && this.heapIds.length > 0) {
      this.sinkFromRoot(lastId);
    }
    return smallestId;
  }

  private sinkFromRoot(taskId: string): void {
    const heapSize = this.heapIds.length;
    let idx = 0;

    while (2 * idx + 1 < heapSize) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = leftIdx + 1;
      const hasSmallerRight =
        rightIdx < heapSize && this.heapIds[rightIdx]! < this.heapIds[leftIdx]!;
      const childIdx = hasSmallerRight ? rightIdx : leftIdx;

      const childId = this.heapIds[childIdx]!;
      if (taskId <= childId) {
        break;
      }
      this.heapIds[idx] = childId;
      idx = childIdx;
    }

    this.heapIds[idx] = taskId;
  }
}
