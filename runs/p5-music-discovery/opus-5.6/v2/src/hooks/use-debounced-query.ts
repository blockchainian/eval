import { useEffect, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 200;

/** Trims the typed query and waits for a pause in typing; clearing is immediate. */
export function useDebouncedQuery(typedQuery: string): string {
  const trimmedQuery = typedQuery.trim();
  const [settledQuery, setSettledQuery] = useState(trimmedQuery);

  useEffect(() => {
    const timer = setTimeout(
      () => setSettledQuery(trimmedQuery),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [trimmedQuery]);

  return trimmedQuery === '' ? '' : settledQuery;
}
