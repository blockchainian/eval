import { useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistActionBar } from '@/features/artist-profile/artist-action-bar';
import { ArtistHeroHeader } from '@/features/artist-profile/artist-hero-header';
import {
  ArtistClipCard,
  ArtistEventRow,
  ArtistMerchCard,
} from '@/features/artist-profile/artist-tab-items';
import { ArtistTrackRow } from '@/features/artist-profile/artist-track-row';
import {
  useToggleFollowArtistMutation,
  useToggleSavedItemMutation,
  useUpdatePlaybackMutation,
} from '@/hooks/use-music-mutations';
import { fetchArtistProfile } from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/query-keys';
import { colors, radius, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

type ArtistListRow =
  | { kind: 'track'; key: string; track: ArtistPopularTrack }
  | { kind: 'clip'; key: string; clip: ArtistClip }
  | { kind: 'event'; key: string; event: ArtistEventItem }
  | { kind: 'merch'; key: string; merchItem: ArtistMerchItem };

function buildTabRows(
  profile: ArtistProfileResponse,
  activeTab: string,
): ArtistListRow[] {
  const normalizedTab = activeTab.toLowerCase();

  if (normalizedTab === 'clips') {
    return profile.clips.map((clip) => ({
      kind: 'clip',
      key: `clip-${clip.id}`,
      clip,
    }));
  }

  if (normalizedTab === 'events') {
    return profile.events.map((event) => ({
      kind: 'event',
      key: `event-${event.id}`,
      event,
    }));
  }

  if (normalizedTab === 'merch') {
    return profile.merch.map((merchItem) => ({
      kind: 'merch',
      key: `merch-${merchItem.id}`,
      merchItem,
    }));
  }

  return profile.popularTracks.map((track) => ({
    kind: 'track',
    key: `track-${track.id}`,
    track,
  }));
}

function getSectionHeading(activeTab: string): string {
  const normalizedTab = activeTab.toLowerCase();

  if (normalizedTab === 'clips') {
    return 'Clips';
  }

  if (normalizedTab === 'events') {
    return 'Upcoming Events';
  }

  if (normalizedTab === 'merch') {
    return 'Merch';
  }

  return 'Popular';
}

export function ArtistProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const artistSlug =
    typeof slug === 'string' && slug.length > 0 ? slug : 'laufey';

  const [selectedTab, setSelectedTab] = useState<string>('Music');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const followMutation = useToggleFollowArtistMutation();
  const saveMutation = useToggleSavedItemMutation();
  const playbackMutation = useUpdatePlaybackMutation(artistSlug);

  function handleGoBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  if (isLoading) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View style={styles.stateContainer}>
        <Pressable
          testID="artist-back-button"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={handleGoBack}
          style={[styles.errorBackButton, { top: insets.top + 4 }]}
        >
          <SymbolView
            name="chevron.left"
            tintColor={colors.white}
            size={22}
            weight="semibold"
          />
        </Pressable>

        <Text style={styles.errorTitle}>Unable to load artist</Text>
        <Text style={styles.errorSubtitle}>
          Check your connection and try again.
        </Text>

        <Pressable
          testID="artist-retry-button"
          accessibilityRole="button"
          accessibilityLabel="Retry"
          onPress={() => {
            void refetch();
          }}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.retryButtonLabel}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const profile = data;
  const availableTabs = profile.tabs.length > 0 ? profile.tabs : ['Music'];
  const activeTab = availableTabs.includes(selectedTab)
    ? selectedTab
    : availableTabs[0];
  const rows = buildTabRows(profile, activeTab);
  const sectionHeading = getSectionHeading(activeTab);

  function handleClipPreview() {
    const featuredClip = profile.clips[0];
    const clipTitle = featuredClip?.title ?? `${profile.name} Clip`;
    const duration = featuredClip?.durationLabel ?? '0:30';

    Alert.alert(clipTitle, `Clip preview • ${duration}`, [{ text: 'Close' }]);
  }

  function handleToggleFollow() {
    followMutation.mutate({ slug: profile.slug });
  }

  function handleHeaderOverflow() {
    const followOption = profile.isFollowing ? 'Unfollow' : 'Follow';
    const shareOption = 'Share Artist';

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: profile.name,
          options: [followOption, shareOption, 'Cancel'],
          cancelButtonIndex: 2,
        },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            handleToggleFollow();
          } else if (buttonIndex === 1) {
            Alert.alert(
              profile.name,
              `Share link ready for ${profile.name}.`,
              [{ text: 'OK' }],
            );
          }
        },
      );
      return;
    }

    Alert.alert(profile.name, undefined, [
      { text: followOption, onPress: handleToggleFollow },
      {
        text: shareOption,
        onPress: () => {
          Alert.alert(
            profile.name,
            `Share link ready for ${profile.name}.`,
            [{ text: 'OK' }],
          );
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function handleToggleShuffle() {
    playbackMutation.mutate({
      shuffleEnabled: !profile.playback.shuffleEnabled,
    });
  }

  function handleTogglePlay() {
    const fallbackTrackId = profile.popularTracks[0]?.id ?? null;

    playbackMutation.mutate({
      trackId: profile.playback.activeTrackId ?? fallbackTrackId,
      isPlaying: !profile.playback.isPlaying,
    });
  }

  function handlePressTrack(track: ArtistPopularTrack) {
    if (profile.playback.activeTrackId === track.id) {
      playbackMutation.mutate({
        trackId: track.id,
        isPlaying: !profile.playback.isPlaying,
      });
      return;
    }

    playbackMutation.mutate({
      trackId: track.id,
      isPlaying: true,
    });
  }

  function handleTrackOverflow(track: ArtistPopularTrack) {
    const saveOption = track.isSaved
      ? 'Remove from Library'
      : 'Save to Library';

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: track.title,
          options: [saveOption, 'Cancel'],
          cancelButtonIndex: 1,
        },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            saveMutation.mutate({ itemId: track.id });
          }
        },
      );
      return;
    }

    Alert.alert(track.title, undefined, [
      {
        text: saveOption,
        onPress: () => {
          saveMutation.mutate({ itemId: track.id });
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function handlePressClip(clip: ArtistClip) {
    Alert.alert(clip.title, `Clip preview • ${clip.durationLabel}`, [
      { text: 'Close' },
    ]);
  }

  function handleToggleEventSave(event: ArtistEventItem) {
    saveMutation.mutate({ itemId: event.id });
  }

  function handlePressMerch(merchItem: ArtistMerchItem) {
    Alert.alert(
      merchItem.title,
      `${merchItem.priceDisplay} • Available in the official artist store.`,
      [{ text: 'Close' }],
    );
  }

  function renderRow({ item }: { item: ArtistListRow }) {
    if (item.kind === 'track') {
      const isActiveTrack = profile.playback.activeTrackId === item.track.id;

      return (
        <ArtistTrackRow
          track={item.track}
          isActiveTrack={isActiveTrack}
          onPressTrack={handlePressTrack}
          onPressOverflow={handleTrackOverflow}
        />
      );
    }

    if (item.kind === 'clip') {
      return <ArtistClipCard clip={item.clip} onPressClip={handlePressClip} />;
    }

    if (item.kind === 'event') {
      return (
        <ArtistEventRow
          event={item.event}
          isSavePending={saveMutation.isPending}
          onPressSave={handleToggleEventSave}
        />
      );
    }

    return (
      <ArtistMerchCard
        merchItem={item.merchItem}
        onPressMerch={handlePressMerch}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <ArtistHeroHeader
              artistName={profile.name}
              heroImageKey={profile.heroImageKey}
              onPressBack={handleGoBack}
            />

            <ArtistActionBar
              artistName={profile.name}
              monthlyListenersLabel={profile.monthlyListenersLabel}
              clipPreviewImageKey={profile.clipPreviewImageKey}
              isFollowing={profile.isFollowing}
              isFollowPending={followMutation.isPending}
              playback={profile.playback}
              tabs={availableTabs}
              activeTab={activeTab}
              onPressClipPreview={handleClipPreview}
              onPressFollow={handleToggleFollow}
              onPressOverflow={handleHeaderOverflow}
              onPressShuffle={handleToggleShuffle}
              onPressPlayToggle={handleTogglePlay}
              onSelectTab={setSelectedTab}
            />

            <Text style={styles.sectionHeading}>{sectionHeading}</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptySection}>
            <Text style={styles.emptyText}>Nothing here yet.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  listContent: {
    paddingBottom: 110,
  },
  sectionHeading: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingTop: 18,
    paddingBottom: spacing.md,
  },
  stateContainer: {
    flex: 1,
    backgroundColor: colors.artistBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  errorBackButton: {
    position: 'absolute',
    left: spacing.sm,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    height: 44,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.artistBackground,
  },
  pressed: {
    opacity: 0.75,
  },
  emptySection: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
});
