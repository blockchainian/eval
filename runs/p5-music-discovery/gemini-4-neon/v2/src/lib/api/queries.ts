import type { SearchFilterKey } from '@/types/music';

export const musicQueryKeys = {
  discover: () => ['discover'] as const,
  searchRoot: () => ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  artistRoot: () => ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
  playback: () => ['playback'] as const,
};
