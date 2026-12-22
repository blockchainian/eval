import { queryOptions } from '@tanstack/react-query';
import {
  fetchArtistProfile,
  fetchDiscover,
  searchCatalog,
} from '@/lib/api/client';
import type { SearchFilterKey } from '@/types/music';

export const SEARCH_QUERY_SCOPE = 'search';
export const ARTIST_QUERY_SCOPE = 'artist';

export function discoverQueryOptions() {
  return queryOptions({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });
}

export function searchQueryOptions(query: string, filter: SearchFilterKey) {
  return queryOptions({
    queryKey: [SEARCH_QUERY_SCOPE, query, filter],
    queryFn: () => searchCatalog(query, filter),
  });
}

export function artistQueryOptions(slug: string) {
  return queryOptions({
    queryKey: [ARTIST_QUERY_SCOPE, slug],
    queryFn: () => fetchArtistProfile(slug),
  });
}
