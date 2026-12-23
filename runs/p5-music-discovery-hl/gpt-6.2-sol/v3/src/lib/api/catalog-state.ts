import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from './client';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

export function useFollowArtist(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (following: boolean) => toggleArtistFollow(slug, following),
    onSuccess: async ({ isFollowing }) => {
      queryClient.setQueryData<ArtistProfileResponse>(['artist', slug], (profile) =>
        profile && { ...profile, isFollowing },
      );
      queryClient.setQueriesData<SearchResponse>({ queryKey: ['search'] }, (search) =>
        search?.topArtist?.slug === slug
          ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
          : search,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['artist', slug] }),
        queryClient.invalidateQueries({ queryKey: ['search'] }),
      ]);
    },
    onError: () => Alert.alert('Couldn’t update follow status', 'Please try again.'),
  });
}

export function useSaveCatalogItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (saved: boolean) => toggleSavedItem(itemId, saved),
    onSuccess: async ({ isSaved }) => {
      function updateSaved<Entry extends { id: string; isSaved: boolean }>(entry: Entry): Entry {
        return entry.id === itemId ? { ...entry, isSaved } : entry;
      }

      queryClient.setQueriesData<SearchResponse>({ queryKey: ['search'] }, (search) =>
        search && {
          ...search,
          results: search.results.map(updateSaved),
          upcomingEvent: search.upcomingEvent && updateSaved(search.upcomingEvent),
        },
      );
      queryClient.setQueriesData<ArtistProfileResponse>({ queryKey: ['artist'] }, (profile) =>
        profile && {
          ...profile,
          events: profile.events.map(updateSaved),
          popularTracks: profile.popularTracks.map(updateSaved),
        },
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['artist'] }),
        queryClient.invalidateQueries({ queryKey: ['search'] }),
      ]);
    },
    onError: () => Alert.alert('Couldn’t update your library', 'Please try again.'),
  });
}
