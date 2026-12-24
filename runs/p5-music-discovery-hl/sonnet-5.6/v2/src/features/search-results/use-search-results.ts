import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { SearchFilterKey } from '@/types/music';

export function useSearchResults(query: string, filter: SearchFilterKey) {
  return useQuery({
    queryKey: queryKeys.search(query, filter),
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });
}
