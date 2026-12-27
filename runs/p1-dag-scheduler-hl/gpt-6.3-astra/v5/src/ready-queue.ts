// A min-heap keeps newly released tasks ordered alongside already waiting tasks.
export class ReadyQueue {
  private readonly taskIds: string[] = [];

  add(taskId: string): void {
    let index = this.taskIds.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      const parentId = this.taskIds[parent]!;
      if (parentId <= taskId) {
        break;
      }
      this.taskIds[index] = parentId;
      index = parent;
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
      let child = index * 2 + 1;
      const rightId = this.taskIds[child + 1];
      if (rightId !== undefined && rightId < this.taskIds[child]!) {
        child++;
      }
      if (this.taskIds[child]! >= lastId) {
        break;
      }
      this.taskIds[index] = this.taskIds[child]!;
      index = child;
    }
    this.taskIds[index] = lastId;
    return firstId;
  }
}
