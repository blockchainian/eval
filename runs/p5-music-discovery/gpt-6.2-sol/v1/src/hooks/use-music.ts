import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchArtistProfile,
  fetchDiscover,
  searchCatalog,
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import type { PlaybackUpdateInput, SearchFilterKey } from '@/types/music';

export function useDiscoveryHome() {
  return useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
}

export function useSearchResults(query: string, filter: SearchFilterKey) {
  const searchQuery = query.trim();

  return useQuery({
    queryKey: ['search', searchQuery, filter],
    queryFn: ({ signal }) => searchCatalog(searchQuery, filter, signal),
    placeholderData: keepPreviousData,
  });
}

export function useArtistProfile(slug: string) {
  return useQuery({
    queryKey: ['artist', slug],
    queryFn: () => fetchArtistProfile(slug),
  });
}

export function useFollowArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slug: string) => toggleArtistFollow(slug),
    onSuccess: ({ slug }) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['search'] }),
      queryClient.invalidateQueries({ queryKey: ['artist', slug] }),
    ]),
  });
}

export function useSaveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (itemId: string) => toggleSavedItem(itemId),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['search'] }),
      queryClient.invalidateQueries({ queryKey: ['artist'] }),
    ]),
  });
}

export function useUpdatePlayback(slug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['artist', slug] }),
  });
}
