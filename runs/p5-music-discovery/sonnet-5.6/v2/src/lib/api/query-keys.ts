import type { SearchFilterKey } from '@/types/music';

export const queryKeys = {
  discover: ['discover'] as const,
  allSearches: ['search'] as const,
  search: (searchQuery: string, searchFilter: SearchFilterKey) =>
    ['search', searchQuery, searchFilter] as const,
  allArtists: ['artist'] as const,
  artist: (artistSlug: string) => ['artist', artistSlug] as const,
};
