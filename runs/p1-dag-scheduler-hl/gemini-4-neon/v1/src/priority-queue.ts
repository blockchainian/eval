export function compareTaskIds(left: string, right: string): number {
  if (left < right) {
    return -1;
  }

  if (left > right) {
    return 1;
  }

  return 0;
}

export class LexicographicalMinHeap {
  private readonly items: string[] = [];

  get size(): number {
    return this.items.length;
  }

  push(taskId: string): void {
    this.items.push(taskId);
    this.siftUp(this.items.length - 1);
  }

  pop(): string | undefined {
    const count = this.items.length;

    if (count === 0) {
      return undefined;
    }

    const smallest = this.items[0];
    const last = this.items.pop();

    if (count > 1 && last !== undefined) {
      this.items[0] = last;
      this.siftDown(0);
    }

    return smallest;
  }

  clear(): void {
    this.items.length = 0;
  }

  private siftUp(startIndex: number): void {
    let index = startIndex;

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const current = this.items[index];
      const parent = this.items[parentIndex];

      if (current === undefined || parent === undefined) {
        break;
      }

      if (compareTaskIds(current, parent) >= 0) {
        break;
      }

      this.items[index] = parent;
      this.items[parentIndex] = current;
      index = parentIndex;
    }
  }

  private siftDown(startIndex: number): void {
    let index = startIndex;
    const count = this.items.length;

    while (true) {
      const leftIndex = index * 2 + 1;
      const rightIndex = leftIndex + 1;
      let smallestIndex = index;

      const current = this.items[smallestIndex];
      const left = this.items[leftIndex];

      if (
        leftIndex < count &&
        left !== undefined &&
        current !== undefined &&
        compareTaskIds(left, current) < 0
      ) {
        smallestIndex = leftIndex;
      }

      const smallest = this.items[smallestIndex];
      const right = this.items[rightIndex];

      if (
        rightIndex < count &&
        right !== undefined &&
        smallest !== undefined &&
        compareTaskIds(right, smallest) < 0
      ) {
        smallestIndex = rightIndex;
      }

      if (smallestIndex === index) {
        break;
      }

      const target = this.items[index];
      const replacement = this.items[smallestIndex];

      if (target === undefined || replacement === undefined) {
        break;
      }

      this.items[index] = replacement;
      this.items[smallestIndex] = target;
      index = smallestIndex;
    }
  }
}
