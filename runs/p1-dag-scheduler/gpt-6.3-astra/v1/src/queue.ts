export class ReadyQueue {
  readonly #heap: string[] = [];

  get size(): number {
    return this.#heap.length;
  }

  push(id: string): void {
    const heap = this.#heap;
    let index = heap.length;

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (heap[parent]! <= id) {
        break;
      }

      heap[index] = heap[parent]!;
      index = parent;
    }
    heap[index] = id;
  }

  pop(): string | undefined {
    const heap = this.#heap;
    const first = heap[0];
    const last = heap.pop();
    if (last === undefined || heap.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < heap.length) {
      const left = 2 * index + 1;
      const right = left + 1;
      const child = right < heap.length && heap[right]! < heap[left]! ? right : left;
      if (heap[child]! >= last) {
        break;
      }

      heap[index] = heap[child]!;
      index = child;
    }
    heap[index] = last;

    return first;
  }
}
