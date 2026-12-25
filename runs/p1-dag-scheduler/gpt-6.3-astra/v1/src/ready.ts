/** Min-heap of ready task IDs in JavaScript string order. */
export class ReadyQueue {
  private readonly heap: string[] = [];

  push(id: string): void {
    let index = this.heap.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.heap[parent]! <= id) {
        break;
      }
      this.heap[index] = this.heap[parent]!;
      index = parent;
    }
    this.heap[index] = id;
  }

  pop(): string | undefined {
    const first = this.heap[0];
    const last = this.heap.pop();
    if (last === undefined || this.heap.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < this.heap.length) {
      let child = 2 * index + 1;
      const right = child + 1;
      if (right < this.heap.length && this.heap[right]! < this.heap[child]!) {
        child = right;
      }
      if (this.heap[child]! >= last) {
        break;
      }
      this.heap[index] = this.heap[child]!;
      index = child;
    }
    this.heap[index] = last;
    return first;
  }
}
