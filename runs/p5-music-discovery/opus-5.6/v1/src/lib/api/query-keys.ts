import type { SearchFilterKey } from '@/types/music';

/** Every query whose data can change through a follow, save or playback mutation starts with `catalog`. */
export const queryKeys = {
  discover: ['discover'] as const,
  catalog: ['catalog'] as const,
  searches: ['catalog', 'search'] as const,
  search: (query: string, filter: SearchFilterKey) => ['catalog', 'search', query, filter] as const,
  artists: ['catalog', 'artist'] as const,
  artist: (slug: string) => ['catalog', 'artist', slug] as const,
};
