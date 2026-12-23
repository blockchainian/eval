import { useEffect, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 250;

/** Tracks the typed query and the debounced query that is sent to the API. */
export function useSearchQueryText(initialQuery: string) {
  const [typedQuery, setTypedQuery] = useState(initialQuery);
  const [searchedQuery, setSearchedQuery] = useState(initialQuery.trim());

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      setSearchedQuery(typedQuery.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(debounceTimer);
  }, [typedQuery]);

  function clearQuery() {
    setTypedQuery('');
    setSearchedQuery('');
  }

  return { typedQuery, searchedQuery, setTypedQuery, clearQuery };
}
