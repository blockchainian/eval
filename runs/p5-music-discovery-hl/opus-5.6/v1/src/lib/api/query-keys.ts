import type { SearchFilterKey } from '@/types/music';

export const queryKeys = {
  discover: ['discover'] as const,
  searches: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  artists: ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
};
