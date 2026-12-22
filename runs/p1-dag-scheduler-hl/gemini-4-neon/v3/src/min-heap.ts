export type Comparator<T> = (a: T, b: T) => number;

export function compareLexicographically(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

export class MinHeap<T> {
  private readonly items: T[] = [];
  private readonly compare: Comparator<T>;

  constructor(compare: Comparator<T>) {
    this.compare = compare;
  }

  get size(): number {
    return this.items.length;
  }

  push(item: T): void {
    this.items.push(item);
    this.siftUp(this.items.length - 1);
  }

  pop(): T | undefined {
    const length = this.items.length;
    if (length === 0) {
      return undefined;
    }

    const top = this.items[0];
    const last = this.items.pop();
    if (length > 1 && last !== undefined) {
      this.items[0] = last;
      this.siftDown(0);
    }

    return top;
  }

  clear(): void {
    this.items.length = 0;
  }

  private siftUp(startIndex: number): void {
    let index = startIndex;
    while (index > 0) {
      const parentIndex = (index - 1) >> 1;
      const current = this.items[index]!;
      const parent = this.items[parentIndex]!;
      if (this.compare(current, parent) >= 0) {
        break;
      }
      this.items[index] = parent;
      this.items[parentIndex] = current;
      index = parentIndex;
    }
  }

  private siftDown(startIndex: number): void {
    const length = this.items.length;
    let index = startIndex;

    while (true) {
      const leftIndex = (index << 1) + 1;
      const rightIndex = leftIndex + 1;
      let smallestIndex = index;

      if (
        leftIndex < length &&
        this.compare(this.items[leftIndex]!, this.items[smallestIndex]!) < 0
      ) {
        smallestIndex = leftIndex;
      }

      if (
        rightIndex < length &&
        this.compare(this.items[rightIndex]!, this.items[smallestIndex]!) < 0
      ) {
        smallestIndex = rightIndex;
      }

      if (smallestIndex === index) {
        break;
      }

      const temp = this.items[index]!;
      this.items[index] = this.items[smallestIndex]!;
      this.items[smallestIndex] = temp;
      index = smallestIndex;
    }
  }
}
