import type { SearchFilterKey } from '@/types/music';

export const queryKeys = {
  discover: ['discover'] as const,
  searchAll: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  artistAll: ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
  playback: ['playback'] as const,
};
