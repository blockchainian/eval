import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistActionBar } from '@/features/artist-profile/artist-action-bar';
import { ArtistHeroHeader } from '@/features/artist-profile/artist-hero-header';
import {
  ArtistClipsSection,
  ArtistEventsSection,
  ArtistMerchSection,
} from '@/features/artist-profile/artist-secondary-sections';
import { ArtistTabStrip } from '@/features/artist-profile/artist-tab-strip';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import {
  usePlaybackMutation,
  useToggleFollowMutation,
  useToggleSaveMutation,
} from '@/hooks/use-music-mutations';
import { fetchArtistProfile } from '@/lib/api/client';
import { presentActionMenu } from '@/lib/native-sheet';
import { queryKeys } from '@/lib/query-keys';
import {
  colors,
  radius,
  spacing,
  TAB_BAR_CONTENT_HEIGHT,
  typography,
} from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface ArtistProfileScreenProps {
  slug: string;
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<string>('Music');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });

  const followMutation = useToggleFollowMutation();
  const saveMutation = useToggleSaveMutation();
  const playbackMutation = usePlaybackMutation(slug);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  };

  const handleTogglePlay = () => {
    if (!data) {
      return;
    }

    const { activeTrackId, isPlaying } = data.playback;
    const firstTrackId = data.popularTracks[0]?.id ?? null;

    if (isPlaying) {
      playbackMutation.mutate({ isPlaying: false });
      return;
    }

    playbackMutation.mutate({
      trackId: activeTrackId ?? firstTrackId,
      isPlaying: true,
    });
  };

  const handleToggleShuffle = () => {
    if (!data) {
      return;
    }

    playbackMutation.mutate({
      shuffleEnabled: !data.playback.shuffleEnabled,
    });
  };

  const handlePressTrack = (track: ArtistPopularTrack) => {
    if (!data) {
      return;
    }

    const isSameTrack = data.playback.activeTrackId === track.id;
    playbackMutation.mutate({
      trackId: track.id,
      isPlaying: isSameTrack ? !data.playback.isPlaying : true,
    });
  };

  const handlePressArtistOverflow = () => {
    if (!data) {
      return;
    }

    presentActionMenu(data.name, [
      {
        label: data.isFollowing ? 'Unfollow' : 'Follow',
        onPress: () => {
          followMutation.mutate({
            slug: data.slug,
            following: !data.isFollowing,
          });
        },
      },
      {
        label: 'Share Artist',
        onPress: () => {
          Alert.alert('Share Artist', `Link copied for ${data.name}.`);
        },
      },
    ]);
  };

  const handlePressTrackOverflow = (track: ArtistPopularTrack) => {
    presentActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          saveMutation.mutate({ itemId: track.id, saved: !track.isSaved });
        },
      },
    ]);
  };

  const handlePressClipPreview = () => {
    if (!data) {
      return;
    }

    const firstClip = data.clips[0];
    Alert.alert(
      firstClip?.title ?? `${data.name} Clips`,
      firstClip
        ? `Previewing clip (${firstClip.durationLabel})`
        : `Explore clips from ${data.name}.`,
    );
  };

  const bottomPadding =
    TAB_BAR_CONTENT_HEIGHT + Math.max(insets.bottom, 8) + 24;

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centerState]}>
        <ActivityIndicator
          testID="artist-loading-indicator"
          color={colors.accent}
          size="large"
        />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[styles.container, styles.centerState]}>
        <Text style={styles.errorTitle}>Unable to load artist profile</Text>
        <Pressable
          testID="artist-retry-button"
          accessibilityRole="button"
          accessibilityLabel="Retry loading artist profile"
          onPress={() => {
            void refetch();
          }}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.retryLabel}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const resolvedTab = data.tabs.includes(activeTab)
    ? activeTab
    : (data.tabs[0] ?? 'Music');
  const isMusicTab = resolvedTab === 'Music';

  return (
    <View style={styles.container}>
      <FlatList
        testID="artist-profile-list"
        data={isMusicTab ? data.popularTracks : []}
        keyExtractor={(track) => track.id}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        ListHeaderComponent={
          <View>
            <ArtistHeroHeader
              name={data.name}
              heroImageKey={data.heroImageKey}
              topInset={insets.top}
              onPressBack={handleBack}
            />

            <ArtistActionBar
              artistName={data.name}
              monthlyListenersLabel={data.monthlyListenersLabel}
              clipPreviewImageKey={data.clipPreviewImageKey}
              isFollowing={data.isFollowing}
              playback={data.playback}
              isFollowPending={followMutation.isPending}
              isPlaybackPending={playbackMutation.isPending}
              onPressClipPreview={handlePressClipPreview}
              onToggleFollow={() => followMutation.mutate({ slug: data.slug })}
              onPressOverflow={handlePressArtistOverflow}
              onToggleShuffle={handleToggleShuffle}
              onTogglePlay={handleTogglePlay}
            />

            <ArtistTabStrip
              tabs={data.tabs}
              activeTab={resolvedTab}
              onSelectTab={setActiveTab}
            />

            {isMusicTab ? (
              <Text accessibilityRole="header" style={styles.popularHeading}>
                Popular
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <PopularTrackRow
            track={item}
            isActivePlaying={
              data.playback.activeTrackId === item.id && data.playback.isPlaying
            }
            onPressTrack={handlePressTrack}
            onPressOverflow={handlePressTrackOverflow}
          />
        )}
        ListFooterComponent={
          resolvedTab === 'Clips' ? (
            <ArtistClipsSection clips={data.clips} />
          ) : resolvedTab === 'Events' ? (
            <ArtistEventsSection
              events={data.events}
              onToggleSave={(itemId) => saveMutation.mutate({ itemId })}
              isSavePending={saveMutation.isPending}
            />
          ) : resolvedTab === 'Merch' ? (
            <ArtistMerchSection merch={data.merch} />
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  popularHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingTop: 18,
    paddingBottom: 8,
  },
  errorTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textOnLight,
  },
  pressed: {
    opacity: 0.72,
  },
});
