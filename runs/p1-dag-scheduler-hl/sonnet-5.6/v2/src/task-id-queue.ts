/** Min-heap that yields task IDs in standard string comparison order. */
export class TaskIdQueue {
  private readonly taskIds: string[] = [];

  get size(): number {
    return this.taskIds.length;
  }

  push(taskId: string): void {
    let idx = this.taskIds.length;

    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const parentId = this.taskIds[parentIdx]!;
      if (parentId <= taskId) {
        break;
      }
      this.taskIds[idx] = parentId;
      idx = parentIdx;
    }

    this.taskIds[idx] = taskId;
  }

  pop(): string | undefined {
    const smallestTaskId = this.taskIds[0];
    const lastTaskId = this.taskIds.pop();
    if (lastTaskId === undefined || this.taskIds.length === 0) {
      return smallestTaskId;
    }

    // Sift the former last ID down from the root.
    let idx = 0;
    while (2 * idx + 1 < this.taskIds.length) {
      let childIdx = 2 * idx + 1;
      if (childIdx + 1 < this.taskIds.length && this.taskIds[childIdx + 1]! < this.taskIds[childIdx]!) {
        childIdx += 1;
      }
      if (lastTaskId <= this.taskIds[childIdx]!) {
        break;
      }
      this.taskIds[idx] = this.taskIds[childIdx]!;
      idx = childIdx;
    }
    this.taskIds[idx] = lastTaskId;

    return smallestTaskId;
  }
}
