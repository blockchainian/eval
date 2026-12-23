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
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventCalendarTile } from '@/components/ui/event-calendar-tile';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { ScreenFeedbackState } from '@/components/ui/screen-feedback-state';
import { ArtistActionBar } from '@/features/artist-profile/artist-action-bar';
import { ArtistContentTabs } from '@/features/artist-profile/artist-content-tabs';
import { ArtistHeroHeader } from '@/features/artist-profile/artist-hero-header';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import {
  useToggleFollowMutation,
  useToggleSavedItemMutation,
  useUpdatePlaybackMutation,
} from '@/hooks/use-music-mutations';
import { fetchArtistProfile } from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { presentNativeActionMenu } from '@/lib/ui/action-sheet';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
} from '@/types/music';

export function ArtistProfileScreen() {
  const insets = useSafeAreaInsets();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const artistSlug = typeof slug === 'string' && slug.length > 0 ? slug : 'laufey';

  const [selectedTab, setSelectedTab] = useState<string>('Music');

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const followMutation = useToggleFollowMutation();
  const saveMutation = useToggleSavedItemMutation();
  const playbackMutation = useUpdatePlaybackMutation();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/search');
  };

  const bottomContentPadding =
    layout.tabBarContentHeight + insets.bottom + spacing.xxl;

  if (isPending) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator
          testID="artist-loading-indicator"
          color={colors.accent}
          size="large"
        />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ScreenFeedbackState
          testID="artist-error-state"
          title="Couldn't load artist"
          message="This artist profile could not be loaded right now."
          actionLabel="Try again"
          onActionPress={() => {
            void refetch();
          }}
        />
      </View>
    );
  }

  const activeTab = data.tabs.includes(selectedTab)
    ? selectedTab
    : (data.tabs[0] ?? 'Music');

  const handleToggleFollow = () => {
    followMutation.mutate({
      slug: data.slug,
      following: !data.isFollowing,
    });
  };

  const handleHeaderMenu = () => {
    presentNativeActionMenu(data.name, [
      {
        label: data.isFollowing ? 'Unfollow' : 'Follow',
        onPress: handleToggleFollow,
      },
      {
        label: 'Share Artist',
        onPress: () => {
          Alert.alert(data.name, `Share ${data.name} with friends.`);
        },
      },
    ]);
  };

  const handleClipPreview = (clip?: ArtistClip) => {
    const featuredClip = clip ?? data.clips[0];
    if (!featuredClip) {
      return;
    }

    Alert.alert(
      featuredClip.title,
      `${data.name} • Clip (${featuredClip.durationLabel})`,
      [{ text: 'Close' }],
    );
  };

  const handleToggleShuffle = () => {
    playbackMutation.mutate({
      shuffleEnabled: !data.playback.shuffleEnabled,
    });
  };

  const handleTogglePlayPause = () => {
    if (data.playback.isPlaying) {
      playbackMutation.mutate({ isPlaying: false });
      return;
    }

    const trackIdToPlay =
      data.playback.activeTrackId ?? data.popularTracks[0]?.id ?? null;

    playbackMutation.mutate({
      trackId: trackIdToPlay,
      isPlaying: true,
    });
  };

  const handlePressTrack = (track: ArtistPopularTrack) => {
    const isCurrentTrackPlaying =
      data.playback.activeTrackId === track.id && data.playback.isPlaying;

    if (isCurrentTrackPlaying) {
      playbackMutation.mutate({
        trackId: track.id,
        isPlaying: false,
      });
      return;
    }

    playbackMutation.mutate({
      trackId: track.id,
      isPlaying: true,
    });
  };

  const handleTrackOverflow = (track: ArtistPopularTrack) => {
    presentNativeActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          saveMutation.mutate({
            itemId: track.id,
            saved: !track.isSaved,
          });
        },
      },
    ]);
  };

  const handleToggleSaveEvent = (eventItem: ArtistEventItem) => {
    saveMutation.mutate({
      itemId: eventItem.id,
      saved: !eventItem.isSaved,
    });
  };

  const handlePressMerch = (merchItem: ArtistMerchItem) => {
    Alert.alert(merchItem.title, `${merchItem.priceDisplay}`, [
      { text: 'OK' },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomContentPadding }}
      >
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
          onPressClipPreview={() => handleClipPreview()}
          onToggleFollow={handleToggleFollow}
          onPressHeaderMenu={handleHeaderMenu}
          onToggleShuffle={handleToggleShuffle}
          onTogglePlayPause={handleTogglePlayPause}
        />

        <ArtistContentTabs
          tabs={data.tabs}
          activeTab={activeTab}
          onSelectTab={setSelectedTab}
        />

        {activeTab === 'Music' ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Popular
            </Text>

            {data.popularTracks.map((track) => {
              const isActivelyPlaying =
                data.playback.activeTrackId === track.id &&
                data.playback.isPlaying;

              return (
                <PopularTrackRow
                  key={track.id}
                  track={track}
                  isActivelyPlaying={isActivelyPlaying}
                  onPressTrack={handlePressTrack}
                  onPressOverflow={handleTrackOverflow}
                />
              );
            })}
          </View>
        ) : null}

        {activeTab === 'Clips' ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Clips
            </Text>

            <View style={styles.clipsGrid}>
              {data.clips.map((clip) => (
                <Pressable
                  key={clip.id}
                  testID={`artist-clip-card-${clip.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
                  onPress={() => handleClipPreview(clip)}
                  style={({ pressed }) => [
                    styles.clipCard,
                    pressed && styles.pressed,
                  ]}
                >
                  <Image
                    source={IMAGE_ASSETS[clip.imageKey]}
                    style={styles.clipCardImage}
                    contentFit="cover"
                  />
                  <Text style={styles.clipCardTitle} numberOfLines={2}>
                    {clip.title}
                  </Text>
                  <Text style={styles.clipCardDuration}>
                    {clip.durationLabel}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {activeTab === 'Events' ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Upcoming Events
            </Text>

            {data.events.map((eventItem) => (
              <View
                key={eventItem.id}
                testID={`artist-event-row-${eventItem.id}`}
                style={styles.eventRow}
              >
                <EventCalendarTile
                  monthShort={eventItem.monthShort}
                  dayOfMonth={eventItem.dayOfMonth}
                />

                <View style={styles.eventTextBlock}>
                  <Text style={styles.eventTitle} numberOfLines={1}>
                    {eventItem.title}
                  </Text>
                  <Text style={styles.eventVenue} numberOfLines={1}>
                    {eventItem.venue}
                  </Text>
                </View>

                <SaveCircleButton
                  testID={`artist-event-save-${eventItem.id}`}
                  isSaved={eventItem.isSaved}
                  itemTitle={`${eventItem.title} at ${eventItem.venue}`}
                  onPress={() => handleToggleSaveEvent(eventItem)}
                />
              </View>
            ))}
          </View>
        ) : null}

        {activeTab === 'Merch' ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Merch
            </Text>

            {data.merch.map((merchItem) => (
              <Pressable
                key={merchItem.id}
                testID={`artist-merch-row-${merchItem.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
                onPress={() => handlePressMerch(merchItem)}
                style={({ pressed }) => [
                  styles.merchRow,
                  pressed && styles.pressed,
                ]}
              >
                <Image
                  source={IMAGE_ASSETS[merchItem.imageKey]}
                  style={styles.merchImage}
                  contentFit="cover"
                />
                <View style={styles.merchTextBlock}>
                  <Text style={styles.merchTitle} numberOfLines={2}>
                    {merchItem.title}
                  </Text>
                  <Text style={styles.merchPrice}>{merchItem.priceDisplay}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.artistCanvas,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    paddingTop: spacing.lg,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  clipsGrid: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  clipCard: {
    flex: 1,
    gap: 6,
  },
  clipCardImage: {
    width: '100%',
    height: 180,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  clipCardTitle: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  clipCardDuration: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  eventRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    gap: spacing.md,
  },
  eventTextBlock: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    ...typography.trackTitle,
    color: colors.textPrimary,
  },
  eventVenue: {
    ...typography.caption,
    color: colors.textMuted,
  },
  merchRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  merchImage: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  merchTextBlock: {
    flex: 1,
    gap: 4,
  },
  merchTitle: {
    ...typography.trackTitle,
    color: colors.textPrimary,
  },
  merchPrice: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.72,
  },
});
