// Binary min-heap that yields task ids in lexicographical order.
export class TaskIdQueue {
  private readonly taskIdHeap: string[] = [];

  get size(): number {
    return this.taskIdHeap.length;
  }

  push(taskId: string): void {
    let idx = this.taskIdHeap.length;
    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const parentTaskId = this.taskIdHeap[parentIdx]!;
      if (parentTaskId <= taskId) {
        break;
      }
      this.taskIdHeap[idx] = parentTaskId;
      idx = parentIdx;
    }
    this.taskIdHeap[idx] = taskId;
  }

  pop(): string | undefined {
    const smallestTaskId = this.taskIdHeap[0];
    const lastTaskId = this.taskIdHeap.pop();
    if (lastTaskId === undefined || this.taskIdHeap.length === 0) {
      return smallestTaskId;
    }

    // Sift the former last element down from the root.
    let idx = 0;
    while (2 * idx + 1 < this.taskIdHeap.length) {
      let childIdx = 2 * idx + 1;
      const rightTaskId = this.taskIdHeap[childIdx + 1];
      if (rightTaskId !== undefined && rightTaskId < this.taskIdHeap[childIdx]!) {
        childIdx += 1;
      }
      const childTaskId = this.taskIdHeap[childIdx]!;
      if (lastTaskId <= childTaskId) {
        break;
      }
      this.taskIdHeap[idx] = childTaskId;
      idx = childIdx;
    }
    this.taskIdHeap[idx] = lastTaskId;

    return smallestTaskId;
  }
}
