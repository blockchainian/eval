import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventRow, FollowButton, LibraryMenu, SaveButton } from '@/components/library-actions';
import { MusicButton } from '@/components/ui/music-button';
import { useToggleFollow } from '@/hooks/use-library';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
  PlaybackUpdateInput,
} from '@/types/music';

type ArtistEntry = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const { data: artist, error, refetch } = useQuery({
    queryKey: ['artist', slug],
    queryFn: () => fetchArtistProfile(slug),
  });

  return (
    <View style={styles.screen}>
      {artist ? (
        <ArtistSections artist={artist} bottomInset={bottom} />
      ) : error ? (
        <MusicButton style={styles.center} onPress={() => refetch()}>
          <Text style={styles.title}>{error.message}</Text>
          <Text style={styles.subtitle}>Try again</Text>
        </MusicButton>
      ) : (
        <ActivityIndicator color="white" style={styles.center} />
      )}

      <MusicButton
        accessibilityLabel="Back"
        style={[styles.back, { top: Math.max(0, top - 13) }]}
        onPress={() => router.canGoBack() ? router.back() : router.replace('/search')}
      >
        <SymbolView name="chevron.left" size={16} tintColor="white" />
      </MusicButton>
    </View>
  );
}

function ArtistSections({ artist, bottomInset }: {
  artist: ArtistProfileResponse;
  bottomInset: number;
}) {
  const [sectionIndex, setSectionIndex] = useState(0);
  const sections = [artist.popularTracks, artist.clips, artist.events, artist.merch];
  const queryClient = useQueryClient();
  const playback = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['artist', artist.slug] }),
    onError: (error) => Alert.alert('Playback unavailable', error.message),
  });

  return (
    <FlatList<ArtistEntry>
      data={sections[sectionIndex]}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: bottomInset + 72 }}
      ListHeaderComponent={
        <>
          <View style={styles.hero}>
            <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
            <Text accessibilityRole="header" style={styles.name} adjustsFontSizeToFit numberOfLines={1}>
              {artist.name}
            </Text>
          </View>

          <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
          <ArtistControls
            artist={artist}
            isUpdating={playback.isPending}
            updatePlayback={playback.mutate}
          />

          <View style={styles.tabs} accessibilityRole="tablist">
            {artist.tabs.map((label, index) => (
              <MusicButton
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: index === sectionIndex }}
                hitSlop={5}
                style={[styles.tab, index === sectionIndex && styles.selectedTab]}
                onPress={() => setSectionIndex(index)}
              >
                <Text style={[styles.tabLabel, index === sectionIndex && styles.selectedLabel]}>
                  {label}
                </Text>
              </MusicButton>
            ))}
          </View>

          {sectionIndex === 0 && (
            <Text accessibilityRole="header" style={styles.heading}>Popular</Text>
          )}
        </>
      }
      renderItem={({ item }) => {
        if ('venue' in item) {
          return <EventRow event={item} />;
        }

        if ('rank' in item) {
          const isActive = artist.playback.activeTrackId === item.id;
          return (
            <PopularTrackRow
              track={item}
              isActive={isActive}
              isUpdating={playback.isPending}
              onPress={() => playback.mutate({
                trackId: item.id,
                isPlaying: !isActive || !artist.playback.isPlaying,
              })}
            />
          );
        }

        const details = (
          <>
            <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
            <View style={styles.details}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.subtitle}>
                {'durationLabel' in item ? item.durationLabel : item.priceDisplay}
              </Text>
            </View>
          </>
        );
        if ('durationLabel' in item) {
          return (
            <MusicButton style={styles.entry} onPress={() => previewClip(item)}>
              {details}
            </MusicButton>
          );
        }

        return <View style={styles.entry}>{details}</View>;
      }}
    />
  );
}

function ArtistControls({ artist, isUpdating, updatePlayback }: {
  artist: ArtistProfileResponse;
  isUpdating: boolean;
  updatePlayback: (input: PlaybackUpdateInput) => void;
}) {
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;
  const trackId = activeTrackId ?? artist.popularTracks[0]?.id;
  const preview = artist.clips[0];
  const follow = useToggleFollow();

  function showArtistOptions() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: artist.name,
        options: [artist.isFollowing ? 'Unfollow' : 'Follow', 'Cancel'],
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index === 0) {
          follow.mutate(artist);
        }
      },
    );
  }

  return (
    <View style={styles.controls}>
      {preview && (
        <MusicButton
          accessibilityLabel="Preview clip"
          hitSlop={6}
          style={styles.preview}
          onPress={() => previewClip(preview)}
        >
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.thumbnail} />
        </MusicButton>
      )}

      <FollowButton artist={artist} />
      <MusicButton
        accessibilityLabel="Artist options"
        style={styles.options}
        onPress={showArtistOptions}
      >
        <SymbolView name="ellipsis" tintColor="white" size={18} />
      </MusicButton>

      <MusicButton
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: shuffleEnabled }}
        disabled={isUpdating}
        style={styles.shuffle}
        onPress={() => updatePlayback({ shuffleEnabled: !shuffleEnabled })}
      >
        <SymbolView name="shuffle" size={23} tintColor={shuffleEnabled ? colors.accent : colors.textSecondary} />
      </MusicButton>
      <MusicButton
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        disabled={isUpdating || !trackId}
        style={styles.play}
        onPress={() => updatePlayback({ trackId, isPlaying: !isPlaying })}
      >
        <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={18} tintColor="black" />
      </MusicButton>
    </View>
  );
}

function previewClip(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

function PopularTrackRow({ track, isActive, isUpdating, onPress }: {
  track: ArtistPopularTrack;
  isActive: boolean;
  isUpdating: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.trackRow}>
      <MusicButton
        accessibilityLabel={track.title}
        accessibilityState={{ selected: isActive }}
        accessibilityValue={{ text: track.playCountDisplay }}
        disabled={isUpdating}
        onPress={onPress}
        style={styles.track}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />
        <View style={styles.details}>
          <Text style={[styles.title, isActive && styles.activeTitle]}>{track.title}</Text>
          <View style={styles.plays}>
            {track.hasVideo && (
              <>
                <SymbolView name="play.rectangle" size={12} tintColor={colors.textSecondary} />
                <Text style={styles.subtitle}>Video •</Text>
              </>
            )}
            <Text style={styles.subtitle}>{track.playCountDisplay}</Text>
          </View>
        </View>
      </MusicButton>
      {track.isSaved && <SaveButton item={track} />}
      <LibraryMenu item={track} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  back: {
    position: 'absolute', left: 9, width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  hero: { aspectRatio: 393 / 318, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 8 },
  name: { fontSize: 48, fontWeight: '900', letterSpacing: -1.6, color: 'white', lineHeight: 58 },
  listeners: {
    marginHorizontal: 16, marginTop: 8, marginBottom: 8, fontSize: 13,
    lineHeight: 18, fontVariant: ['tabular-nums'], color: '#B8B8B8',
  },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingHorizontal: 16 },
  preview: {
    width: 32, height: 40, padding: 2, borderWidth: 2, borderColor: '#A8A8A8',
    borderRadius: 7, borderCurve: 'continuous', marginRight: 24,
  },
  thumbnail: { flex: 1, borderRadius: 3, borderCurve: 'continuous' },
  options: { width: 44, height: 44, marginLeft: 14, alignItems: 'center', justifyContent: 'center' },
  shuffle: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    marginLeft: 'auto', marginRight: 10,
  },
  play: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, paddingHorizontal: 16 },
  tab: { minHeight: 40, justifyContent: 'center', paddingTop: 4, borderBottomWidth: 2, borderColor: 'transparent' },
  selectedTab: { borderColor: colors.accent },
  tabLabel: { color: colors.textSecondary, fontSize: 16 },
  selectedLabel: { color: 'white', fontWeight: '700' },
  heading: {
    fontSize: 20, fontWeight: '700', color: 'white', lineHeight: 24,
    marginHorizontal: 16, marginTop: 20, marginBottom: 8,
  },
  entry: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
  trackRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10 },
  track: { flexDirection: 'row', alignItems: 'center', flex: 1, minHeight: 64, paddingVertical: 8 },
  rank: { fontSize: 13, color: 'white', width: 14, marginRight: 12, textAlign: 'center' },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  details: { marginLeft: 12, gap: 4, flex: 1 },
  title: { color: 'white', fontSize: 16, lineHeight: 20 },
  activeTitle: { color: colors.accent },
  plays: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
});
