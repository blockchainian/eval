import { useEffect, useState } from 'react';

const TYPING_PAUSE_MS = 200;

/** Returns the query to request: typing waits for a pause, clearing does not. */
export function useDebouncedQuery(typedQuery: string) {
  const trimmedQuery = typedQuery.trim();
  const [settledQuery, setSettledQuery] = useState(trimmedQuery);

  useEffect(() => {
    const typingPause = setTimeout(
      () => setSettledQuery(trimmedQuery),
      TYPING_PAUSE_MS,
    );

    return () => clearTimeout(typingPause);
  }, [trimmedQuery]);

  return trimmedQuery === '' ? '' : settledQuery;
}
