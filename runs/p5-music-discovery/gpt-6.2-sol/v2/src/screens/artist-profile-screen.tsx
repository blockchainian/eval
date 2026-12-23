import { useState } from 'react';
import { ActionSheetIOS, Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatalogCover, CatalogRow, EventRow, showLibraryMenu } from '@/components/music/catalog-row';
import { LoadFeedback } from '@/components/music/load-feedback';
import { FollowButton, IconButton, playbackGreen, selectWithHaptics } from '@/components/music/music-controls';
import { useCatalogMutations } from '@/lib/api/catalog-mutations';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistProfileResponse } from '@/types/music';

const profileBackground = '#111111';

function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

function showClip(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

type ArtistContentRow =
  | { kind: 'Music'; track: ArtistProfileResponse['popularTracks'][number] }
  | { kind: 'Clips'; clip: ArtistClip }
  | { kind: 'Events'; event: ArtistProfileResponse['events'][number] }
  | { kind: 'Merch'; merch: ArtistProfileResponse['merch'][number] };

function getArtistRows(artist: ArtistProfileResponse, tab: string): ArtistContentRow[] {
  switch (tab) {
    case 'Music': return artist.popularTracks.map((track) => ({ kind: 'Music', track }));
    case 'Clips': return artist.clips.map((clip) => ({ kind: 'Clips', clip }));
    case 'Events': return artist.events.map((event) => ({ kind: 'Events', event }));
    case 'Merch': return artist.merch.map((merch) => ({ kind: 'Merch', merch }));
    default: return [];
  }
}

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<string>();
  const queryClient = useQueryClient();
  const artistQueryKey = ['artist', slug];
  const { data: artist, isError, refetch } = useQuery({
    queryKey: artistQueryKey, queryFn: () => fetchArtistProfile(slug),
  });
  const { follow, save } = useCatalogMutations();
  const playbackMutation = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: async (playback) => {
      await queryClient.cancelQueries({ queryKey: artistQueryKey });
      queryClient.setQueryData<ArtistProfileResponse>(artistQueryKey, (profile) =>
        profile && { ...profile, playback });
      await queryClient.invalidateQueries({ queryKey: artistQueryKey });
    },
    onError: () => Alert.alert('Could not update playback', 'Please try again.'),
  });

  const back = <IconButton icon="chevron.left" label="Back" style={styles.back} onPress={goBack} />;
  if (!artist) {
    return <View style={[styles.screen, { paddingTop: top }]}>
      {back}
      {isError
        ? <LoadFeedback message="Unable to load artist profile." retry={() => void refetch()} />
        : <LoadFeedback />}
    </View>;
  }

  const activeTab = selectedTab ?? artist.tabs[0];
  const { playback } = artist;
  const trackToPlay = playback.activeTrackId ?? artist.popularTracks[0]?.id;
  const preview = artist.clips[0];
  const followArtist = () => follow.mutate({ slug: artist.slug, following: !artist.isFollowing });

  function showArtistMenu() {
    ActionSheetIOS.showActionSheetWithOptions({
      options: ['Cancel', artist?.isFollowing ? 'Unfollow' : 'Follow'],
      cancelButtonIndex: 0,
      userInterfaceStyle: 'dark',
    }, (index) => {
      if (index === 1) {
        followArtist();
      }
    });
  }

  return (
    <FlatList style={styles.screen} data={getArtistRows(artist, activeTab)}
      keyExtractor={(row) => {
        switch (row.kind) {
          case 'Music': return row.track.id;
          case 'Clips': return row.clip.id;
          case 'Events': return row.event.id;
          case 'Merch': return row.merch.id;
        }
      }}
      contentContainerStyle={{ paddingBottom: bottom + 58 }}
      ListHeaderComponent={
        <>
          <View style={[styles.hero, { paddingTop: top }]}>
            <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['#11111148', 'transparent', profileBackground]}
              locations={[0, 0.44, 1]} style={StyleSheet.absoluteFill} />
            {back}
            <Text accessibilityRole="header" style={styles.artistName}>{artist.name}</Text>
          </View>

          <View style={styles.controls}>
            <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
            <View style={styles.actions}>
              <View style={styles.actionGroup}>
                {preview && <Pressable accessibilityRole="button" accessibilityLabel="Preview clip"
                  onPress={() => selectWithHaptics(() => showClip(preview))}
                  style={({ pressed }) => [styles.previewTarget, pressed && styles.pressed]}>
                  <View style={styles.previewFrame}>
                    <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.previewImage} />
                  </View>
                </Pressable>}
                <FollowButton compact following={artist.isFollowing} disabled={follow.isPending} onPress={followArtist} />
                <IconButton icon="ellipsis" label="Artist options" tint={colors.textSecondary}
                  disabled={follow.isPending} onPress={showArtistMenu} />
              </View>

              <View style={styles.actionGroup}>
                <IconButton icon="shuffle" label="Shuffle" selected={playback.shuffleEnabled}
                  disabled={playbackMutation.isPending}
                  tint={playback.shuffleEnabled ? playbackGreen : colors.textSecondary}
                  onPress={() => playbackMutation.mutate({ shuffleEnabled: !playback.shuffleEnabled })} />
                <IconButton icon={playback.isPlaying ? 'pause.fill' : 'play.fill'}
                  label={playback.isPlaying ? 'Pause' : 'Play'} tint="#000" style={styles.play}
                  disabled={!trackToPlay || playbackMutation.isPending}
                  onPress={() => playbackMutation.mutate({ trackId: trackToPlay, isPlaying: !playback.isPlaying })} />
              </View>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {artist.tabs.map((tab) => (
              <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: activeTab === tab }}
                onPress={() => selectWithHaptics(() => setSelectedTab(tab))}
                style={({ pressed }) => [styles.tab, activeTab === tab && styles.activeTab, pressed && styles.pressed]}>
                <Text style={[styles.tabLabel, activeTab === tab && styles.activeTabLabel]}>{tab}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {activeTab === 'Music' && <Text accessibilityRole="header" style={styles.popular}>Popular</Text>}
        </>
      }
      renderItem={({ item: row }) => {
        switch (row.kind) {
          case 'Music': {
            const { track } = row;
            const active = playback.isPlaying && playback.activeTrackId === track.id;
            return <View style={styles.contentRow}>
              <CatalogRow title={track.title} active={active} disabled={playbackMutation.isPending}
                onPress={() => playbackMutation.mutate({ trackId: track.id, isPlaying: !active })}
                accessibilityLabel={(active ? 'Pause ' : 'Play ') + track.title + ', ' + track.playCountDisplay + ' plays'}
                artwork={
                  <>
                    <Text style={styles.rank}>{track.rank}</Text>
                    <CatalogCover imageKey={track.imageKey} />
                  </>
                }
                subtitle={
                  <View style={styles.trackMetadata}>
                    {track.hasVideo && <SymbolView name="video" size={13} tintColor={colors.textSecondary} />}
                    <Text style={styles.playCount}>
                      {track.hasVideo ? 'Video • ' : ''}{track.playCountDisplay}
                    </Text>
                  </View>
                }
                actions={<IconButton icon="ellipsis"
                  label={track.title + ' options'} selected={track.isSaved}
                  tint={track.isSaved ? playbackGreen : colors.textSecondary} disabled={save.isPending}
                  onPress={() => showLibraryMenu(track.isSaved,
                    () => save.mutate({ id: track.id, saved: !track.isSaved }))} />}
              />
            </View>;
          }
          case 'Clips':
            return <View style={styles.contentRow}><CatalogRow title={row.clip.title}
              subtitle={row.clip.durationLabel} artwork={<CatalogCover imageKey={row.clip.imageKey} />}
              onPress={() => showClip(row.clip)} /></View>;
          case 'Events':
            return <View style={styles.contentRow}><EventRow event={row.event} disabled={save.isPending}
              onSave={() => save.mutate({ id: row.event.id, saved: !row.event.isSaved })} /></View>;
          case 'Merch':
            return <View style={styles.contentRow}><CatalogRow title={row.merch.title}
              subtitle={row.merch.priceDisplay} artwork={<CatalogCover imageKey={row.merch.imageKey} />} /></View>;
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: profileBackground },
  hero: { minHeight: 318, justifyContent: 'space-between' },
  back: { alignSelf: 'flex-start', marginLeft: 5 },
  artistName: { color: '#fff', fontSize: 52, fontWeight: '800', marginHorizontal: 16, marginTop: 10 },
  controls: { paddingHorizontal: 16, gap: 10, paddingTop: 5, paddingBottom: 8 },
  listeners: { color: colors.textSecondary, fontSize: 14, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', rowGap: 6 },
  actionGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewTarget: { width: 44, height: 44, justifyContent: 'center' },
  previewFrame: { width: 32, height: 40, borderWidth: 2, padding: 2, borderColor: colors.textMuted, borderRadius: 5, borderCurve: 'continuous' },
  previewImage: { width: 24, height: 32, borderRadius: 2, borderCurve: 'continuous' },
  play: { width: 49, height: 49, borderRadius: 25, borderCurve: 'continuous', backgroundColor: playbackGreen },
  tabs: { paddingHorizontal: 16, gap: 24 },
  tab: { minWidth: 44, minHeight: 44, justifyContent: 'center', borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: playbackGreen },
  tabLabel: { color: colors.textSecondary, fontSize: 15, textAlign: 'center' },
  activeTabLabel: { color: '#fff', fontWeight: '700' },
  popular: { color: '#fff', fontSize: 20, fontWeight: '700', marginHorizontal: 16, marginTop: 17, marginBottom: 5 },
  contentRow: { paddingHorizontal: 16 },
  rank: { width: 16, color: '#fff', fontSize: 15, textAlign: 'center' },
  trackMetadata: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  playCount: { flexShrink: 1, color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.65 },
});
