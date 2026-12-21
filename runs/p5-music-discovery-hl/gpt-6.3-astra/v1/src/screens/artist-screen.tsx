import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Action } from '@/components/ui/action';
import { ArtistHeader } from '@/features/artist/artist-header';
import { ArtistRow, type ArtistItem } from '@/features/artist/artist-row';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import type { ArtistProfileResponse } from '@/types/music';
import { colors } from '@/theme';

export function ArtistScreen({ slug }: { slug: string }) {
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState(0);
  const client = useQueryClient();
  const queryKey = ['artist', slug];
  const { data, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchArtistProfile(slug),
  });
  const playback = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: (state) => {
      if (client.isFetching({ queryKey })) {
        return client.invalidateQueries({ queryKey });
      }

      client.setQueryData<ArtistProfileResponse>(queryKey, (current) =>
        current && { ...current, playback: state },
      );
    },
    onError: () => Alert.alert('Unable to update playback.'),
  });

  function play(trackId: string) {
    if (data && !playback.isPending) {
      const { activeTrackId, isPlaying } = data.playback;
      playback.mutate({ trackId, isPlaying: trackId !== activeTrackId || !isPlaying });
    }
  }

  const items = data && [data.popularTracks, data.clips, data.events, data.merch][section];

  return (
    <View style={styles.screen}>
      {data ? (
        <FlatList<ArtistItem>
          data={items}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingBottom: insets.bottom + 64 }}
          ListHeaderComponent={
            <ArtistHeader
              artist={data}
              section={section}
              onSelect={setSection}
              onPlay={() => play(data.playback.activeTrackId ?? data.popularTracks[0].id)}
              onShuffle={() => {
                if (!playback.isPending) {
                  playback.mutate({ shuffleEnabled: !data.playback.shuffleEnabled });
                }
              }}
            />
          }
          renderItem={({ item }) => (
            <ArtistRow item={item} active={data.playback.activeTrackId === item.id} onPlay={play} />
          )}
        />
      ) : isError ? (
        <Action onPress={() => refetch()} style={styles.retry}>
          <Text style={styles.error}>Unable to load artist profile. Tap to retry.</Text>
        </Action>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
      <Action
        accessibilityLabel="Back"
        style={[styles.back, { top: Math.max(0, insets.top - 12) }]}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/search');
          }
        }}>
        <SymbolView name="chevron.left" size={17} tintColor="white" />
      </Action>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111', justifyContent: 'center' },
  retry: { padding: 20, alignSelf: 'center' },
  error: { color: colors.textSecondary },
  back: {
    position: 'absolute',
    left: 10,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
