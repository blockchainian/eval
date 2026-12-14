export class ReadyQueue {
  readonly #ids: string[] = [];

  push(id: string): void {
    const ids = this.#ids;
    let index = ids.length;

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (ids[parent]! <= id) {
        break;
      }

      ids[index] = ids[parent]!;
      index = parent;
    }

    ids[index] = id;
  }

  pop(): string | undefined {
    const ids = this.#ids;
    const first = ids[0];
    const last = ids.pop();
    if (last === undefined || ids.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < ids.length) {
      let child = 2 * index + 1;
      if (child + 1 < ids.length && ids[child + 1]! < ids[child]!) {
        child++;
      }
      if (last <= ids[child]!) {
        break;
      }

      ids[index] = ids[child]!;
      index = child;
    }

    ids[index] = last;
    return first;
  }
}
