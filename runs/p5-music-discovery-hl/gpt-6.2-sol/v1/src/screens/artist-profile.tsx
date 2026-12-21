import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Control, FollowButton, Icon, IconButton } from '@/components/ui/controls';
import { FeedState } from '@/components/ui/feed-state';
import { ArtistSectionRow, getArtistEntries, previewClip } from '@/features/discovery/artist-sections';
import { showMenu, useCatalogActions } from '@/features/discovery/catalog-actions';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { PlaybackUpdateInput } from '@/types/music';

function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

export function ArtistProfile({ slug }: { slug: string }) {
  const { top, bottom } = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<string>();
  const query = useQuery({ queryKey: ['artist', slug], queryFn: () => fetchArtistProfile(slug) });
  const { follow, save } = useCatalogActions();
  const updatingPlayback = useRef(false);
  const playback = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: () => query.refetch(),
    onError: () => Alert.alert('Unable to update playback'),
    onSettled: () => { updatingPlayback.current = false; },
  });

  function play(update: PlaybackUpdateInput) {
    if (!updatingPlayback.current) {
      updatingPlayback.current = true;
      playback.mutate(update);
    }
  }

  const artist = query.data;
  const tab = selectedTab ?? artist?.tabs[0] ?? '';
  const clip = artist?.clips[0];
  const firstTrack = artist?.popularTracks[0];

  return (
    <View style={styles.screen}>
      <FlatList
        data={artist ? getArtistEntries(artist, tab) : []}
        keyExtractor={(entry) => entry.item.id}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 + bottom }}
        ListHeaderComponent={artist && (
          <>
            <View style={styles.hero}>
              <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
              <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
            </View>
            <View style={styles.details}>
              <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
              <View style={styles.actions}>
                {clip && (
                  <Control accessibilityLabel="Preview clip" onPress={() => previewClip(clip)} hitSlop={6} style={styles.preview}>
                    <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={StyleSheet.absoluteFill} />
                  </Control>
                )}
                <FollowButton following={artist.isFollowing} onPress={() => follow(artist.slug)} />
                <IconButton name="ellipsis" label="Artist options" onPress={() => showMenu(artist.name, [
                  { label: artist.isFollowing ? 'Unfollow' : 'Follow', run: () => follow(artist.slug) },
                ])} />
                <View style={styles.spacer} />
                <IconButton
                  name="shuffle"
                  label="Shuffle"
                  size={29}
                  color={artist.playback.shuffleEnabled ? '#1ED860' : colors.textSecondary}
                  selected={artist.playback.shuffleEnabled}
                  onPress={() => play({ shuffleEnabled: !artist.playback.shuffleEnabled })}
                />
                {firstTrack && (
                  <Control
                    accessibilityLabel={artist.playback.isPlaying ? 'Pause' : 'Play'}
                    accessibilityState={{ selected: artist.playback.isPlaying, busy: playback.isPending }}
                    style={styles.play}
                    onPress={() => play({
                      trackId: artist.playback.activeTrackId ?? firstTrack.id,
                      isPlaying: !artist.playback.isPlaying,
                    })}
                  >
                    <Icon name={artist.playback.isPlaying ? 'pause.fill' : 'play.fill'} size={24} color="#050505" />
                  </Control>
                )}
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {artist.tabs.map((label) => (
                <Control key={label} accessibilityRole="tab" accessibilityState={{ selected: label === tab }} onPress={() => setSelectedTab(label)} style={[styles.tab, label === tab && styles.activeTab]}>
                  <Text style={[styles.tabText, label === tab && styles.activeTabText]}>{label}</Text>
                </Control>
              ))}
            </ScrollView>
            <Text accessibilityRole="header" style={styles.heading}>{tab === 'Music' ? 'Popular' : tab}</Text>
          </>
        )}
        ListEmptyComponent={!artist ? (
          <View style={{ paddingTop: top + 44 }}>
            <FeedState loading={query.isPending} message="Unable to load artist profile." retry={() => void query.refetch()} />
          </View>
        ) : <FeedState message={`No ${tab.toLowerCase()} available`} />}
        renderItem={({ item }) => artist ? <ArtistSectionRow entry={item} artist={artist} save={save} play={play} /> : null}
      />
      <View style={[styles.back, { top: top - 12 }]}>
        <IconButton name="chevron.left" label="Back" size={19} onPress={goBack} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121212' },
  hero: { aspectRatio: 1179 / 954, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 10 },
  name: { color: colors.textPrimary, fontSize: 48, fontWeight: '900', letterSpacing: -1.6 },
  back: { position: 'absolute', left: 9 },
  details: { paddingHorizontal: 16, paddingTop: 10 },
  listeners: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  actions: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 13 },
  preview: { width: 32, height: 40, marginRight: 11, borderRadius: 7, borderCurve: 'continuous', borderWidth: 2, borderColor: colors.textSecondary, overflow: 'hidden' },
  spacer: { flex: 1 },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1ED860', justifyContent: 'center', alignItems: 'center' },
  tabs: { paddingHorizontal: 16, gap: 24, marginTop: 5 },
  tab: { minHeight: 35, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', paddingBottom: 1 },
  activeTab: { borderBottomColor: '#1ED860' },
  tabText: { color: colors.textSecondary, fontSize: 16 },
  activeTabText: { color: colors.textPrimary, fontWeight: '700' },
  heading: { marginHorizontal: 16, marginTop: 18, marginBottom: 8, color: colors.textPrimary, fontSize: 20, fontWeight: '700', letterSpacing: -0.5 },
});
