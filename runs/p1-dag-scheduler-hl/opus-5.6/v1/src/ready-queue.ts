/** Task IDs that are ready to start, taken in standard string comparison order. */
export class ReadyQueue {
  readonly #sortedTaskIds: string[] = [];

  get isEmpty(): boolean {
    return this.#sortedTaskIds.length === 0;
  }

  add(taskId: string): void {
    let low = 0;
    let high = this.#sortedTaskIds.length;

    while (low < high) {
      const middle = (low + high) >>> 1;

      if (this.#sortedTaskIds[middle]! < taskId) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }

    this.#sortedTaskIds.splice(low, 0, taskId);
  }

  takeSmallest(): string | undefined {
    return this.#sortedTaskIds.shift();
  }
}
