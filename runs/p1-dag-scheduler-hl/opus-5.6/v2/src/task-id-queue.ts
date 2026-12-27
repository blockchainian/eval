/** Priority queue that yields task IDs in standard JavaScript string order (binary min-heap). */
export class TaskIdQueue {
  private readonly heapTaskIds: string[] = [];

  enqueue(taskId: string): void {
    let idx = this.heapTaskIds.length;

    // Shift larger ancestors down until the new ID fits.
    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const parentTaskId = this.heapTaskIds[parentIdx]!;
      if (parentTaskId <= taskId) {
        break;
      }
      this.heapTaskIds[idx] = parentTaskId;
      idx = parentIdx;
    }

    this.heapTaskIds[idx] = taskId;
  }

  /** Removes and returns the smallest task ID, or undefined when the queue is empty. */
  dequeue(): string | undefined {
    const smallestTaskId = this.heapTaskIds[0];
    const lastTaskId = this.heapTaskIds.pop();

    if (lastTaskId !== undefined && this.heapTaskIds.length > 0) {
      this.replaceRoot(lastTaskId);
    }

    return smallestTaskId;
  }

  private replaceRoot(taskId: string): void {
    const heapSize = this.heapTaskIds.length;
    let idx = 0;

    // Shift smaller children up until the ID fits.
    while (2 * idx + 1 < heapSize) {
      let childIdx = 2 * idx + 1;
      if (childIdx + 1 < heapSize && this.heapTaskIds[childIdx + 1]! < this.heapTaskIds[childIdx]!) {
        childIdx += 1;
      }

      const childTaskId = this.heapTaskIds[childIdx]!;
      if (taskId <= childTaskId) {
        break;
      }
      this.heapTaskIds[idx] = childTaskId;
      idx = childIdx;
    }

    this.heapTaskIds[idx] = taskId;
  }
}
