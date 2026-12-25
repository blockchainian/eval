/**
 * Binary min-heap ordered by standard JavaScript string comparison.
 */
export class LexicographicalMinHeap {
  private readonly entries: string[] = [];

  get size(): number {
    return this.entries.length;
  }

  push(taskId: string): void {
    this.entries.push(taskId);
    this.siftUp(this.entries.length - 1);
  }

  pop(): string | undefined {
    if (this.entries.length === 0) {
      return undefined;
    }

    const smallest = this.entries[0]!;
    const last = this.entries.pop()!;

    if (this.entries.length > 0) {
      this.entries[0] = last;
      this.siftDown(0);
    }

    return smallest;
  }

  clear(): void {
    this.entries.length = 0;
  }

  private siftUp(index: number): void {
    let current = index;

    while (current > 0) {
      const parent = (current - 1) >> 1;
      const currentValue = this.entries[current]!;
      const parentValue = this.entries[parent]!;

      if (currentValue >= parentValue) {
        break;
      }

      this.entries[current] = parentValue;
      this.entries[parent] = currentValue;
      current = parent;
    }
  }

  private siftDown(index: number): void {
    let current = index;
    const length = this.entries.length;

    while (true) {
      const left = (current << 1) + 1;
      const right = left + 1;
      let smallest = current;

      if (left < length && this.entries[left]! < this.entries[smallest]!) {
        smallest = left;
      }

      if (right < length && this.entries[right]! < this.entries[smallest]!) {
        smallest = right;
      }

      if (smallest === current) {
        break;
      }

      const currentValue = this.entries[current]!;
      this.entries[current] = this.entries[smallest]!;
      this.entries[smallest] = currentValue;
      current = smallest;
    }
  }
}
