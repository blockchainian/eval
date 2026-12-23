export class ReadyQueue {
  private readonly taskIds: string[] = [];

  add(taskId: string): void {
    let index = this.taskIds.length;
    this.taskIds.push(taskId);

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parentId = this.taskIds[parentIndex]!;
      if (parentId <= taskId) {
        break;
      }

      this.taskIds[index] = parentId;
      index = parentIndex;
    }

    this.taskIds[index] = taskId;
  }

  take(): string | undefined {
    const firstId = this.taskIds[0];
    const lastId = this.taskIds.pop();
    if (lastId === undefined || this.taskIds.length === 0) {
      return firstId;
    }

    let index = 0;
    while (index * 2 + 1 < this.taskIds.length) {
      const leftIndex = index * 2 + 1;
      const rightIndex = leftIndex + 1;
      const leftId = this.taskIds[leftIndex]!;
      const rightId = this.taskIds[rightIndex];
      const childIndex = rightId !== undefined && rightId < leftId ? rightIndex : leftIndex;
      const childId = this.taskIds[childIndex]!;
      if (lastId <= childId) {
        break;
      }

      this.taskIds[index] = childId;
      index = childIndex;
    }

    this.taskIds[index] = lastId;
    return firstId;
  }
}
