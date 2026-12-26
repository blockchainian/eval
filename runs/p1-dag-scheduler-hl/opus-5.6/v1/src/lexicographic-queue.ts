/** Priority queue of IDs that pops the smallest first under standard string comparison. */
export class LexicographicQueue {
  /** Binary min-heap: the children of index `i` are at `2i + 1` and `2i + 2`. */
  readonly #heap: string[] = [];

  get size(): number {
    return this.#heap.length;
  }

  push(id: string): void {
    let index = this.#heap.length;
    this.#heap.push(id);

    // Move larger ancestors down until the ID fits.
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parentId = this.#heap[parentIndex]!;

      if (parentId <= id) {
        break;
      }

      this.#heap[index] = parentId;
      index = parentIndex;
    }

    this.#heap[index] = id;
  }

  pop(): string | undefined {
    const smallestId = this.#heap[0];
    const lastId = this.#heap.pop();

    if (lastId !== undefined && this.#heap.length > 0) {
      this.#replaceRoot(lastId);
    }

    return smallestId;
  }

  #replaceRoot(id: string): void {
    let index = 0;

    // Move smaller children up until the ID fits.
    while (true) {
      const childIndex = this.#findSmallerChildIndex(index);

      if (childIndex >= this.#heap.length || id <= this.#heap[childIndex]!) {
        break;
      }

      this.#heap[index] = this.#heap[childIndex]!;
      index = childIndex;
    }

    this.#heap[index] = id;
  }

  /** Returns an index past the end of the heap when there are no children. */
  #findSmallerChildIndex(parentIndex: number): number {
    const leftIndex = 2 * parentIndex + 1;
    const rightIndex = leftIndex + 1;

    if (rightIndex < this.#heap.length && this.#heap[rightIndex]! < this.#heap[leftIndex]!) {
      return rightIndex;
    }

    return leftIndex;
  }
}
