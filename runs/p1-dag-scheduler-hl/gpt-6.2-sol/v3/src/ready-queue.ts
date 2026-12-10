export class ReadyQueue {
  private readonly ids: string[] = [];

  push(id: string): void {
    const ids = this.ids;
    let index = ids.length;
    ids.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      const parentId = ids[parent]!;
      if (parentId <= id) {
        break;
      }
      ids[index] = parentId;
      index = parent;
    }

    ids[index] = id;
  }

  pop(): string | undefined {
    const ids = this.ids;
    const first = ids[0];
    const last = ids.pop();
    if (last === undefined || ids.length === 0) {
      return first;
    }

    let index = 0;
    while (index * 2 + 1 < ids.length) {
      const left = index * 2 + 1;
      const right = left + 1;
      const child = right < ids.length && ids[right]! < ids[left]! ? right : left;
      const childId = ids[child]!;
      if (last <= childId) {
        break;
      }
      ids[index] = childId;
      index = child;
    }

    ids[index] = last;
    return first;
  }
}
