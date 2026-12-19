// A min-heap keeps newly unlocked tasks ordered alongside previously ready tasks.
export class ReadyQueue {
  private readonly heap: string[] = [];

  add(id: string): void {
    const heap = this.heap;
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

  take(): string | undefined {
    const heap = this.heap;
    const first = heap[0];
    const last = heap.pop();
    if (last === undefined || !heap.length) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < heap.length) {
      let child = 2 * index + 1;
      if (child + 1 < heap.length && heap[child + 1]! < heap[child]!) {
        child++;
      }
      if (last <= heap[child]!) {
        break;
      }
      heap[index] = heap[child]!;
      index = child;
    }
    heap[index] = last;
    return first;
  }
}
