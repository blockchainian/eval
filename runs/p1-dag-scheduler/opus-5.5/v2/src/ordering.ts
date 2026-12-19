export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Inserts `id` into an array already sorted by `compareIds`, keeping it sorted. */
export function insertSorted(sorted: string[], id: string): void {
  let low = 0;
  let high = sorted.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compareIds(sorted[mid] as string, id) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  sorted.splice(low, 0, id);
}
