export class ReadyQueue {
  private readonly ids: string[] = [];

  add(id: string): void {
    let index = this.ids.length;
    this.ids.push(id);
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parent = this.ids[parentIndex]!;
      if (parent <= id) {
        break;
      }
      this.ids[index] = parent;
      index = parentIndex;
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
      if (last <= this.ids[child]!) {
        break;
      }
      this.ids[index] = this.ids[child]!;
      index = child;
    }
    this.ids[index] = last;
    return first;
  }
}
