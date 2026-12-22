import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow, MoreButton } from '@/components/library-actions';
import { BackButton, ProfileHeader } from '@/features/artist/profile-header';
import { usePlayback } from '@/features/artist/use-playback';
import { fetchArtistProfile } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistEventItem, ArtistMerchItem, ArtistPopularTrack, ArtistProfileResponse } from '@/types/music';

type Item = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;

export default function ArtistProfile() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, isPending, refetch } = useQuery({
    queryKey: ['artist', slug],
    queryFn: () => fetchArtistProfile(slug),
  });

  if (data) {
    return <Profile key={slug} artist={data} />;
  }

  return (
    <View style={styles.container}>
      <BackButton />
      {isPending ? <ActivityIndicator style={styles.loading} color={colors.accent} /> : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Unable to load artist profile. Retry"
          onPress={() => refetch()}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={styles.title}>Unable to load artist profile. Retry</Text>
        </Pressable>
      )}
    </View>
  );
}

function Profile({ artist }: { artist: ArtistProfileResponse }) {
  const { bottom } = useSafeAreaInsets();
  const [tab, selectTab] = useState(artist.tabs[0]);
  const controls = usePlayback(artist);
  const items = [artist.popularTracks, artist.clips, artist.events, artist.merch][artist.tabs.indexOf(tab)];

  function renderItem({ item }: { item: Item }) {
    if ('venue' in item) {
      return <View style={styles.event}><EventRow event={item} /></View>;
    }

    const cover = <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />;
    if (!('rank' in item)) {
      return (
        <View style={[styles.row, styles.secondary]}>
          {cover}
          <View style={styles.details}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.subtitle}>{'priceDisplay' in item ? item.priceDisplay : item.durationLabel}</Text>
          </View>
        </View>
      );
    }

    const playing = artist.playback.isPlaying && artist.playback.activeTrackId === item.id;
    return (
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${item.title}`}
          accessibilityState={{ selected: playing, disabled: controls.isPending }}
          disabled={controls.isPending}
          onPress={() => controls.toggleTrack(item.id)}
          style={({ pressed }) => [styles.track, pressed && styles.pressed]}
        >
          <Text style={styles.rank}>{item.rank}</Text>
          {cover}
          <View style={styles.details}>
            <Text numberOfLines={1} style={[styles.title, playing && styles.playing]}>{item.title}</Text>
            <View style={styles.meta}>
              {item.hasVideo && (
                <>
                  <SymbolView name="play.rectangle" size={14} tintColor={colors.textSecondary} />
                  <Text style={styles.subtitle}>Video •</Text>
                </>
              )}
              <Text style={styles.subtitle}>{item.playCountDisplay}</Text>
            </View>
          </View>
        </Pressable>
        <MoreButton item={item} />
      </View>
    );
  }

  return (
    <FlatList<Item>
      style={styles.container}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: bottom + 65 }}
      ListHeaderComponent={<ProfileHeader artist={artist} tab={tab} selectTab={selectTab} controls={controls} />}
      data={items}
      renderItem={renderItem}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111111' },
  loading: { marginTop: 150 },
  event: { paddingLeft: 16, paddingRight: 8 },
  retry: { alignSelf: 'center', marginTop: 150, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingRight: 8 },
  secondary: { paddingHorizontal: 16 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  pressed: { opacity: 0.6 },
  rank: { minWidth: 44, textAlign: 'center', color: 'white', fontSize: 15 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  details: { flex: 1, marginLeft: 12, gap: 4 },
  title: { color: 'white', fontSize: 16, fontWeight: '500' },
  playing: { color: '#1ED860' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  subtitle: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
});
