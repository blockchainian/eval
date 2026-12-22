import type { SearchFilterKey } from '@/types/music';

export const queryKeys = {
  discover: ['discover'] as const,
  searchFilters: ['search-filters'] as const,
  allSearches: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  allArtists: ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
};
