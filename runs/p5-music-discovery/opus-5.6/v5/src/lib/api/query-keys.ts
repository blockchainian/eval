import type { SearchFilterKey } from '@/types/music';

export const queryKeys = {
  discover: ['discover'] as const,
  allSearches: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  allArtists: ['artist'] as const,
  artist: (artistSlug: string) => ['artist', artistSlug] as const,
};
