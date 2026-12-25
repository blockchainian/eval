import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchArtistProfile } from '@/lib/api/client';
import { presentNativeActionMenu } from '@/lib/feedback/action-menu';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import {
  musicQueryKeys,
  useToggleFollowArtistMutation,
  useToggleSavedItemMutation,
  useUpdatePlaybackMutation,
} from '@/lib/queries/music-queries';
import { colors, radius, spacing, typography } from '@/theme';
import { TAB_BAR_CONTENT_OFFSET } from '@/theme/tokens';
import type { ArtistEventItem, ArtistPopularTrack } from '@/types/music';
import { ArtistActionBar } from './artist-action-bar';
import { ArtistHeroHeader } from './artist-hero-header';
import {
  ArtistClipsSection,
  ArtistEventsSection,
  ArtistMerchSection,
} from './artist-secondary-tabs';
import { ArtistTabStrip } from './artist-tab-strip';
import { PopularTrackRow } from './popular-track-row';

export interface ArtistProfileScreenProps {
  artistSlug: string;
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<string>('Music');

  const {
    data: artist,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: musicQueryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const toggleFollowMutation = useToggleFollowArtistMutation();
  const toggleSavedItemMutation = useToggleSavedItemMutation();
  const updatePlaybackMutation = useUpdatePlaybackMutation(artistSlug);

  const handlePressBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <Pressable
          testID="artist-back-button"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
          onPress={handlePressBack}
          style={({ pressed }) => [
            styles.fallbackBackButton,
            { top: insets.top + spacing.sm },
            pressed && styles.pressed,
          ]}
        >
          <SymbolView
            name="chevron.left"
            size={18}
            tintColor={colors.textPrimary}
          />
        </Pressable>

        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </View>
    );
  }

  if (isError || !artist) {
    return (
      <View style={styles.screen}>
        <Pressable
          testID="artist-back-button"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
          onPress={handlePressBack}
          style={({ pressed }) => [
            styles.fallbackBackButton,
            { top: insets.top + spacing.sm },
            pressed && styles.pressed,
          ]}
        >
          <SymbolView
            name="chevron.left"
            size={18}
            tintColor={colors.textPrimary}
          />
        </Pressable>

        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>Unable to load artist</Text>
          <Text style={styles.errorSubtitle}>
            Check your connection and try again.
          </Text>
          <Pressable
            testID="artist-retry-button"
            accessibilityRole="button"
            accessibilityLabel="Retry loading artist"
            onPress={() => {
              triggerSelectionHaptic();
              void refetch();
            }}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const activeTab = artist.tabs.includes(selectedTab)
    ? selectedTab
    : (artist.tabs[0] ?? 'Music');

  const handleToggleFollow = () => {
    toggleFollowMutation.mutate({ slug: artist.slug });
  };

  const handlePressClipPreview = () => {
    const featuredClip = artist.clips[0];
    const message = featuredClip
      ? `${featuredClip.title} (${featuredClip.durationLabel})`
      : `Previewing short clip from ${artist.name}.`;

    Alert.alert('Artist Clip', message);
  };

  const handlePressHeaderMenu = () => {
    presentNativeActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onPress: handleToggleFollow,
      },
      {
        label: 'Share Artist',
        onPress: () => {
          Alert.alert('Share Artist', `Share link for ${artist.name} is ready.`);
        },
      },
    ]);
  };

  const handleToggleShuffle = () => {
    updatePlaybackMutation.mutate({
      shuffleEnabled: !artist.playback.shuffleEnabled,
    });
  };

  const handleTogglePlay = () => {
    if (!artist.playback.isPlaying && artist.playback.activeTrackId === null) {
      const firstTrackId = artist.popularTracks[0]?.id ?? null;
      updatePlaybackMutation.mutate({
        trackId: firstTrackId,
        isPlaying: true,
      });
      return;
    }

    updatePlaybackMutation.mutate({
      trackId: artist.playback.activeTrackId,
      isPlaying: !artist.playback.isPlaying,
    });
  };

  const handlePressTrack = (track: ArtistPopularTrack) => {
    if (artist.playback.activeTrackId === track.id) {
      updatePlaybackMutation.mutate({
        trackId: track.id,
        isPlaying: !artist.playback.isPlaying,
      });
      return;
    }

    updatePlaybackMutation.mutate({
      trackId: track.id,
      isPlaying: true,
    });
  };

  const handlePressTrackMenu = (track: ArtistPopularTrack) => {
    presentNativeActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          toggleSavedItemMutation.mutate({ itemId: track.id });
        },
      },
    ]);
  };

  const handleToggleSaveEvent = (eventItem: ArtistEventItem) => {
    toggleSavedItemMutation.mutate({ itemId: eventItem.id });
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: insets.bottom + TAB_BAR_CONTENT_OFFSET,
        }}
      >
        <ArtistHeroHeader
          artistName={artist.name}
          heroImageKey={artist.heroImageKey}
          onPressBack={handlePressBack}
        />

        <ArtistActionBar
          artistName={artist.name}
          monthlyListenersLabel={artist.monthlyListenersLabel}
          clipPreviewImageKey={artist.clipPreviewImageKey}
          isFollowing={artist.isFollowing}
          isFollowPending={toggleFollowMutation.isPending}
          playback={artist.playback}
          isPlaybackPending={updatePlaybackMutation.isPending}
          onPressClipPreview={handlePressClipPreview}
          onPressToggleFollow={handleToggleFollow}
          onPressMoreMenu={handlePressHeaderMenu}
          onPressToggleShuffle={handleToggleShuffle}
          onPressTogglePlay={handleTogglePlay}
        />

        <ArtistTabStrip
          tabs={artist.tabs}
          activeTab={activeTab}
          onSelectTab={setSelectedTab}
        />

        {activeTab === 'Music' ? (
          <View style={styles.popularSection}>
            <Text style={styles.popularHeading} accessibilityRole="header">
              Popular
            </Text>

            {artist.popularTracks.map((track) => {
              const isActiveTrack = artist.playback.activeTrackId === track.id;
              const isPlayingTrack = isActiveTrack && artist.playback.isPlaying;

              return (
                <PopularTrackRow
                  key={track.id}
                  track={track}
                  isActiveTrack={isActiveTrack}
                  isPlayingTrack={isPlayingTrack}
                  onPressTrack={handlePressTrack}
                  onPressTrackMenu={handlePressTrackMenu}
                />
              );
            })}
          </View>
        ) : null}

        {activeTab === 'Clips' ? (
          <ArtistClipsSection clips={artist.clips} />
        ) : null}

        {activeTab === 'Events' ? (
          <ArtistEventsSection
            events={artist.events}
            isSavePending={toggleSavedItemMutation.isPending}
            onToggleSaveEvent={handleToggleSaveEvent}
          />
        ) : null}

        {activeTab === 'Merch' ? (
          <ArtistMerchSection merch={artist.merch} />
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  fallbackBackButton: {
    position: 'absolute',
    left: spacing.lg,
    zIndex: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  errorTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
  },
  retryButtonText: {
    ...typography.label,
    fontSize: 14,
    color: colors.black,
  },
  popularSection: {
    paddingTop: spacing.lg,
  },
  popularHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  pressed: {
    opacity: 0.72,
  },
});
