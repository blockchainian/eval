import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchQueryOptions } from '@/lib/api/catalog-queries';
import type { SearchFilterKey, SearchFilterOption, SearchResponse } from '@/types/music';

const SEARCH_DEBOUNCE_MS = 200;

export type CatalogSearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; retrySearch: () => void }
  | { status: 'success'; search: SearchResponse };

export interface CatalogSearch {
  queryText: string;
  changeQueryText: (nextQueryText: string) => void;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  toggleFilter: (filter: SearchFilterKey) => void;
  searchState: CatalogSearchState;
}

/** Runs a debounced catalog search as the query text and filter change. */
export function useCatalogSearch(initialQuery: string): CatalogSearch {
  const [queryText, setQueryText] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery.trim());
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  const {
    data: search,
    isError,
    refetch: refetchSearch,
  } = useQuery(searchQueryOptions(submittedQuery, activeFilter));

  // The empty search supplies the filter chips when the current search has failed.
  const { data: emptySearch, refetch: refetchEmptySearch } = useQuery(
    searchQueryOptions('', 'all'),
  );

  useEffect(() => {
    const debounceTimer = setTimeout(
      () => setSubmittedQuery(queryText.trim()),
      SEARCH_DEBOUNCE_MS,
    );

    return () => clearTimeout(debounceTimer);
  }, [queryText]);

  const changeQueryText = (nextQueryText: string) => {
    setQueryText(nextQueryText);

    if (nextQueryText.trim() === '') {
      setSubmittedQuery('');
    }
  };

  const toggleFilter = (filter: SearchFilterKey) => {
    setActiveFilter(filter === activeFilter ? 'all' : filter);
  };

  const retrySearch = () => {
    void refetchSearch();

    if (!emptySearch) {
      void refetchEmptySearch();
    }
  };

  const resolveSearchState = (): CatalogSearchState => {
    if (queryText.trim() === '') {
      return { status: 'idle' };
    }

    // A response to the empty query only means the typed query is still on its way.
    if (search && search.query !== '') {
      return { status: 'success', search };
    }

    if (isError) {
      return { status: 'error', retrySearch };
    }

    return { status: 'loading' };
  };

  return {
    queryText,
    changeQueryText,
    filters: search?.filters ?? emptySearch?.filters ?? [],
    activeFilter,
    toggleFilter,
    searchState: resolveSearchState(),
  };
}
