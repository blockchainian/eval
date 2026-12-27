import { useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow, FollowButton, MusicButton, TrackMenu } from '@/components/music-controls';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

type ArtistEntry = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [tabIndex, setTabIndex] = useState(0);
  const queryClient = useQueryClient();
  const queryKey = ['artist', slug];
  const { data: artist, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchArtistProfile(slug),
  });
  const playbackMutation = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: () => Alert.alert('Unable to update playback'),
  });

  if (!artist) {
    return (
      <View style={styles.status}>
        <BackButton />
        {isError ? (
          <MusicButton onPress={() => refetch()} style={styles.retry}>
            <Text style={styles.title}>Unable to load artist. Try again</Text>
          </MusicButton>
        ) : <ActivityIndicator color={colors.accent} />}
      </View>
    );
  }

  const { playback, popularTracks, clips, events, merch } = artist;
  const { activeTrackId, isPlaying, shuffleEnabled } = playback;
  const sections = [popularTracks, clips, events, merch];

  function togglePlayback(trackId = activeTrackId ?? popularTracks[0]?.id) {
    if (trackId) {
      playbackMutation.mutate({ trackId, isPlaying: trackId !== activeTrackId || !isPlaying });
    }
  }

  return (
    <FlatList<ArtistEntry>
      style={styles.screen}
      contentContainerStyle={styles.list}
      contentInsetAdjustmentBehavior="never"
      data={sections[tabIndex]}
      renderItem={({ item }) => (
        <ArtistEntryRow
          item={item}
          activeTrackId={activeTrackId}
          isUpdating={playbackMutation.isPending}
          onPlay={() => togglePlayback(item.id)}
        />
      )}
      ListHeaderComponent={
        <>
          <View style={styles.hero}>
            <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
            <BackButton />
            <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
          </View>

          <Text style={[styles.caption, styles.listeners]}>{artist.monthlyListenersLabel}</Text>
          <ArtistControls
            artist={artist}
            isUpdating={playbackMutation.isPending}
            onPlay={() => togglePlayback()}
            onShuffle={() => playbackMutation.mutate({ shuffleEnabled: !shuffleEnabled })}
            onSelectTab={setTabIndex}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {artist.tabs.map((tab, index) => (
              <MusicButton
                key={tab}
                accessibilityLabel={tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: index === tabIndex }}
                style={styles.tab}
                onPress={() => setTabIndex(index)}
              >
                <Text style={index === tabIndex ? styles.selectedTab : styles.tabLabel}>{tab}</Text>
                {index === tabIndex && <View style={styles.underline} />}
              </MusicButton>
            ))}
          </ScrollView>
          {tabIndex === 0 && <Text accessibilityRole="header" style={styles.heading}>Popular</Text>}
        </>
      }
    />
  );
}

type ArtistControlsProps = {
  artist: ArtistProfileResponse;
  isUpdating: boolean;
  onPlay: () => void;
  onShuffle: () => void;
  onSelectTab: (index: number) => void;
};

function ArtistControls({ artist, isUpdating, onPlay, onShuffle, onSelectTab }: ArtistControlsProps) {
  const { clips, popularTracks, playback } = artist;
  const { isPlaying, shuffleEnabled } = playback;

  return (
    <View style={styles.controls}>
      <MusicButton
        accessibilityLabel="Preview clip"
        style={styles.preview}
        onPress={() => previewClip(clips[0])}
      >
        <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.thumbnail} />
      </MusicButton>
      <FollowButton slug={artist.slug} isFollowing={artist.isFollowing} />
      <MusicButton
        style={styles.artistMenu}
        accessibilityLabel={`More about ${artist.name}`}
        onPress={() => ActionSheetIOS.showActionSheetWithOptions({
          title: artist.name,
          options: [...artist.tabs, 'Cancel'],
          cancelButtonIndex: artist.tabs.length,
        }, (index) => {
          if (index < artist.tabs.length) {
            onSelectTab(index);
          }
        })}
      >
        <SymbolView name="ellipsis" size={19} tintColor="white" />
      </MusicButton>
      <MusicButton
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: shuffleEnabled }}
        style={styles.shuffle}
        disabled={isUpdating}
        onPress={onShuffle}
      >
        <SymbolView
          name="shuffle"
          size={26}
          tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
        />
      </MusicButton>
      <MusicButton
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        style={styles.play}
        disabled={isUpdating || !popularTracks.length}
        onPress={onPlay}
      >
        <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={20} tintColor="black" />
      </MusicButton>
    </View>
  );
}

type ArtistEntryRowProps = {
  item: ArtistEntry;
  activeTrackId: string | null;
  isUpdating: boolean;
  onPlay: () => void;
};

function ArtistEntryRow({ item, activeTrackId, isUpdating, onPlay }: ArtistEntryRowProps) {
  if ('monthShort' in item) {
    return <EventRow event={item} />;
  }

  if ('rank' in item) {
    const isActive = activeTrackId === item.id;
    return (
      <View style={styles.trackRow}>
        <MusicButton
          style={styles.trackButton}
          accessibilityLabel={item.title}
          accessibilityState={{ selected: isActive }}
          disabled={isUpdating}
          onPress={onPlay}
        >
          <Text style={styles.rank}>{item.rank}</Text>
          <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
          <View style={styles.details}>
            <Text style={[styles.title, isActive && styles.activeTitle]}>{item.title}</Text>
            <View style={styles.countRow}>
              {item.hasVideo && (
                <>
                  <SymbolView name="play.rectangle" size={12} tintColor={colors.textSecondary} />
                  <Text style={styles.caption}>Video •</Text>
                </>
              )}
              <Text style={styles.caption}>{item.playCountDisplay}</Text>
            </View>
          </View>
        </MusicButton>
        <TrackMenu track={item} />
      </View>
    );
  }

  const isClip = 'durationLabel' in item;
  const content = (
    <>
      <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.caption}>{isClip ? item.durationLabel : item.priceDisplay}</Text>
      </View>
    </>
  );

  if (isClip) {
    return (
      <MusicButton style={styles.entry} onPress={() => previewClip(item)}>
        {content}
      </MusicButton>
    );
  }
  return <View style={styles.entry}>{content}</View>;
}

function BackButton() {
  const { top } = useSafeAreaInsets();
  return (
    <MusicButton
      accessibilityLabel="Back"
      style={[styles.back, { top: Math.max(top - 13, 0) }]}
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/search');
        }
      }}
    >
      <SymbolView name="chevron.left" size={16} tintColor="white" />
    </MusicButton>
  );
}

function previewClip(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111' },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111' },
  retry: { padding: 16 },
  list: { paddingBottom: 110 },
  hero: { width: '100%', aspectRatio: 393 / 318, justifyContent: 'flex-end' },
  back: {
    position: 'absolute', left: 9, width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  name: {
    marginHorizontal: 16, marginBottom: 9, color: 'white',
    fontSize: 48, fontWeight: '800', letterSpacing: -2,
  },
  listeners: { marginHorizontal: 16, marginVertical: 8, lineHeight: 18 },
  controls: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, flexWrap: 'wrap',
  },
  preview: {
    width: 44, height: 44, marginLeft: -6, marginRight: 18,
    justifyContent: 'center', alignItems: 'center',
  },
  thumbnail: {
    width: 32, height: 40, borderRadius: 7, borderCurve: 'continuous',
    borderWidth: 2, borderColor: '#A8A8A8', padding: 4,
  },
  artistMenu: {
    width: 44, height: 44, marginLeft: 14, alignItems: 'center', justifyContent: 'center',
  },
  shuffle: {
    width: 44, height: 44, marginLeft: 'auto', marginRight: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  play: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#1ED860',
    justifyContent: 'center', alignItems: 'center',
  },
  tabs: { paddingHorizontal: 16, gap: 24, paddingBottom: 11 },
  tab: { minHeight: 44, justifyContent: 'center' },
  tabLabel: { color: colors.textSecondary, fontSize: 16 },
  selectedTab: { color: 'white', fontSize: 16, fontWeight: '700', letterSpacing: -0.25 },
  underline: { position: 'absolute', bottom: 4, width: '100%', height: 2, backgroundColor: '#1ED860' },
  heading: {
    marginHorizontal: 16, marginVertical: 4, lineHeight: 28,
    color: 'white', fontSize: 20, fontWeight: '700', letterSpacing: -0.4,
  },
  trackRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10, minHeight: 64 },
  trackButton: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 8 },
  entry: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  rank: { width: 14, marginRight: 12, textAlign: 'center', color: 'white', fontSize: 13 },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  details: { flex: 1, gap: 5, marginHorizontal: 12 },
  title: { color: 'white', fontSize: 16, lineHeight: 22 },
  activeTitle: { color: '#1ED860' },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  caption: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, letterSpacing: -0.22, fontVariant: ['tabular-nums'] },
});
