import { useEffect, useRef, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 250;

/** Tracks the typed text and the settled query that should hit the API. */
export function useSearchInput(initialQuery: string) {
  const [searchText, setSearchText] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery.trim());
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(debounceTimer.current), []);

  function changeSearchText(nextText: string): void {
    setSearchText(nextText);
    clearTimeout(debounceTimer.current);

    const nextQuery = nextText.trim();
    if (nextQuery === '') {
      setSubmittedQuery('');
      return;
    }

    debounceTimer.current = setTimeout(
      () => setSubmittedQuery(nextQuery),
      SEARCH_DEBOUNCE_MS,
    );
  }

  return { searchText, submittedQuery, changeSearchText };
}
