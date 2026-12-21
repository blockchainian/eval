import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { SearchFilterKey } from '@/types/music';

export const SEARCH_DEBOUNCE_MS = 250;

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Live search against GET /api/search. Keeps the previous payload on screen while a
 * new query or filter loads, so results never flash empty between keystrokes.
 */
export function useSearchResults(query: string, filter: SearchFilterKey) {
  const debouncedQuery = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);

  const result = useQuery({
    queryKey: queryKeys.search(debouncedQuery, filter),
    queryFn: () => searchCatalog(debouncedQuery, filter),
    placeholderData: keepPreviousData,
  });

  return { ...result, debouncedQuery };
}
