/** Compares task IDs with standard JavaScript string comparison. */
export function compareIds(a: string, b: string): number {
  if (a < b) {
    return -1;
  }

  return a > b ? 1 : 0;
}

/** Inserts an ID into an ascending array of IDs, keeping it sorted. */
export function insertSorted(ids: string[], id: string): void {
  let low = 0;
  let high = ids.length;

  while (low < high) {
    const middle = (low + high) >>> 1;
    if (compareIds(ids[middle]!, id) < 0) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  ids.splice(low, 0, id);
}
