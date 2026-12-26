/** Binary min-heap of string IDs in standard `<` order. */
export class IdHeap {
  readonly #ids: string[] = [];

  get size(): number {
    return this.#ids.length;
  }

  push(id: string): void {
    let index = this.#ids.length;
    this.#ids.push(id);

    // Move larger ancestors down until the new ID fits.
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parentId = this.#ids[parentIndex]!;
      if (parentId <= id) {
        break;
      }
      this.#ids[index] = parentId;
      index = parentIndex;
    }

    this.#ids[index] = id;
  }

  pop(): string | undefined {
    const smallestId = this.#ids[0];
    const lastId = this.#ids.pop();

    if (lastId !== undefined && this.#ids.length > 0) {
      this.#placeFromRoot(lastId);
    }

    return smallestId;
  }

  /** Fills the vacant root by moving smaller children up until `id` fits. */
  #placeFromRoot(id: string): void {
    let index = 0;

    while (true) {
      const smallerChildIndex = this.#findSmallerChildIndex(index);
      if (smallerChildIndex === undefined) {
        break;
      }

      const smallerChildId = this.#ids[smallerChildIndex]!;
      if (id <= smallerChildId) {
        break;
      }
      this.#ids[index] = smallerChildId;
      index = smallerChildIndex;
    }

    this.#ids[index] = id;
  }

  #findSmallerChildIndex(parentIndex: number): number | undefined {
    const leftIndex = 2 * parentIndex + 1;
    const rightIndex = leftIndex + 1;

    if (leftIndex >= this.#ids.length) {
      return undefined;
    }
    if (rightIndex < this.#ids.length && this.#ids[rightIndex]! < this.#ids[leftIndex]!) {
      return rightIndex;
    }
    return leftIndex;
  }
}
