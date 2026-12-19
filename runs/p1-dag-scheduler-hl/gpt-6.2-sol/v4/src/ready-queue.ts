// Binary min-heap using JavaScript's string comparison.
export class ReadyQueue {
  private readonly ids: string[] = [];

  push(id: string): void {
    let index = this.ids.length;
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

  pop(): string | undefined {
    const first = this.ids[0];
    const last = this.ids.pop();
    if (last === undefined || this.ids.length === 0) {
      return first;
    }

    let index = 0;
    while (index * 2 + 1 < this.ids.length) {
      let child = index * 2 + 1;
      if (child + 1 < this.ids.length && this.ids[child + 1]! < this.ids[child]!) {
        child++;
      }
      const childId = this.ids[child]!;
      if (last <= childId) {
        break;
      }
      this.ids[index] = childId;
      index = child;
    }
    this.ids[index] = last;
    return first;
  }
}
