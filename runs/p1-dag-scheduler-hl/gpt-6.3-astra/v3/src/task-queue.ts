export class TaskQueue {
  private readonly taskIds: string[] = [];

  addTask(taskId: string): void {
    const ids = this.taskIds;
    let idx = ids.length;
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (ids[parent]! <= taskId) {
        break;
      }
      ids[idx] = ids[parent]!;
      idx = parent;
    }
    ids[idx] = taskId;
  }

  takeNextTask(): string | undefined {
    const ids = this.taskIds;
    const nextId = ids[0];
    const lastId = ids.pop();
    if (lastId === undefined || ids.length === 0) {
      return nextId;
    }

    let idx = 0;
    while (2 * idx + 1 < ids.length) {
      let child = 2 * idx + 1;
      if (child + 1 < ids.length && ids[child + 1]! < ids[child]!) {
        child++;
      }
      if (lastId <= ids[child]!) {
        break;
      }
      ids[idx] = ids[child]!;
      idx = child;
    }
    ids[idx] = lastId;
    return nextId;
  }
}
