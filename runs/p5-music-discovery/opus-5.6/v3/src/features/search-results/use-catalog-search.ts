import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

function hasSearchContent(search: SearchResponse): boolean {
  return Boolean(
    search.topArtist ||
      search.upcomingEvent ||
      search.featuring ||
      search.results.length > 0,
  );
}

/** Loads the filter chips, which stay available while results load or fail. */
export function useSearchFilterOptions() {
  const { data: emptySearch } = useQuery({
    queryKey: queryKeys.search('', 'all'),
    queryFn: () => searchCatalog('', 'all'),
  });

  return emptySearch?.filters ?? [];
}

export function useCatalogSearch(query: string, filter: SearchFilterKey) {
  const {
    data: search,
    isPlaceholderData,
    refetch,
    isError,
  } = useQuery({
    queryKey: queryKeys.search(query, filter),
    queryFn: () => searchCatalog(query, filter),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
  });

  // Previous results stay visible while new ones load, but a previous empty
  // response must not flash as the outcome of the new search.
  const visibleSearch =
    query.length > 0 && search && hasSearchContent(search) ? search : null;
  const hasNoResults =
    query.length > 0 && search && !isPlaceholderData && !visibleSearch;

  return {
    visibleSearch,
    hasNoResults: Boolean(hasNoResults),
    hasFailed: isError && !search,
    retrySearch: refetch,
  };
}
