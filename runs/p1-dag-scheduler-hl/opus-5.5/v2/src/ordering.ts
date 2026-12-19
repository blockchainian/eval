/** Standard JavaScript string comparison (UTF-16 code units), not locale-aware. */
export function compareIds(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
}

/** Inserts `id` into the already sorted `ids`, keeping it sorted. */
export function insertSorted(ids: string[], id: string): void {
  let low = 0;
  let high = ids.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (compareIds(ids[middle] as string, id) < 0) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  ids.splice(low, 0, id);
}
