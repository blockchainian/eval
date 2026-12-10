export class ReadyTasks {
  private readonly ids: string[] = [];

  get size(): number {
    return this.ids.length;
  }

  add(id: string): void {
    let index = this.ids.length;
    this.ids.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      const parentId = this.ids[parent]!;
      if (parentId <= id) {
        break;
      }

      this.ids[index] = parentId;
      index = parent;
    }

    this.ids[index] = id;
  }

  take(): string | undefined {
    const first = this.ids[0];
    const last = this.ids.pop();

    if (last === undefined || this.ids.length === 0) {
      return first;
    }

    let index = 0;
    while (index * 2 + 1 < this.ids.length) {
      const left = index * 2 + 1;
      const right = left + 1;
      const child = right < this.ids.length && this.ids[right]! < this.ids[left]! ? right : left;
      const childId = this.ids[child]!;

      if (childId >= last) {
        break;
      }

      this.ids[index] = childId;
      index = child;
    }

    this.ids[index] = last;
    return first;
  }
}
