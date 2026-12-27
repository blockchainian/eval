import { useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  fetchArtistProfile,
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
  PlaybackUpdateInput,
} from '@/types/music';

const DEFAULT_ARTIST_SLUG = 'laufey';
const DEFAULT_TAB_LABEL = 'Music';

export function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const artistSlug =
    typeof slug === 'string' && slug.trim().length > 0
      ? slug.trim()
      : DEFAULT_ARTIST_SLUG;

  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [selectedTabName, setSelectedTabName] = useState<string | null>(null);

  const artistQuery = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const followMutation = useMutation({
    mutationFn: () => toggleArtistFollow(artistSlug),
    onSuccess: (followResponse) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(artistSlug),
        (currentProfile) => {
          if (!currentProfile) {
            return currentProfile;
          }

          return {
            ...currentProfile,
            isFollowing: followResponse.isFollowing,
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.artist(artistSlug),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.searchRoot,
      });
    },
  });

  const saveItemMutation = useMutation({
    mutationFn: (itemId: string) => toggleSavedItem(itemId),
    onSuccess: (savedResponse) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(artistSlug),
        (currentProfile) => {
          if (!currentProfile) {
            return currentProfile;
          }

          return {
            ...currentProfile,
            popularTracks: currentProfile.popularTracks.map((track) => {
              if (track.id !== savedResponse.itemId) {
                return track;
              }

              return { ...track, isSaved: savedResponse.isSaved };
            }),
            events: currentProfile.events.map((eventItem) => {
              if (eventItem.id !== savedResponse.itemId) {
                return eventItem;
              }

              return { ...eventItem, isSaved: savedResponse.isSaved };
            }),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.artist(artistSlug),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.searchRoot,
      });
    },
  });

  const playbackMutation = useMutation({
    mutationFn: (playbackInput: PlaybackUpdateInput) =>
      updatePlaybackState(playbackInput),
    onMutate: (playbackInput) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(artistSlug),
        (currentProfile) => {
          if (!currentProfile) {
            return currentProfile;
          }

          return {
            ...currentProfile,
            playback: {
              activeTrackId:
                playbackInput.trackId !== undefined
                  ? playbackInput.trackId
                  : currentProfile.playback.activeTrackId,
              isPlaying:
                playbackInput.isPlaying !== undefined
                  ? playbackInput.isPlaying
                  : currentProfile.playback.isPlaying,
              shuffleEnabled:
                playbackInput.shuffleEnabled !== undefined
                  ? playbackInput.shuffleEnabled
                  : currentProfile.playback.shuffleEnabled,
            },
          };
        },
      );
    },
    onSuccess: (nextPlaybackState) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(artistSlug),
        (currentProfile) => {
          if (!currentProfile) {
            return currentProfile;
          }

          return {
            ...currentProfile,
            playback: nextPlaybackState,
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.artist(artistSlug),
      });
    },
  });

  const handleBackPress = () => {
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/search');
  };

  if (artistQuery.isPending) {
    return (
      <View style={styles.screen}>
        <View style={styles.centeredState}>
          <ActivityIndicator
            testID="artist-loading-indicator"
            size="large"
            color={colors.accentBright}
          />
        </View>
      </View>
    );
  }

  if (artistQuery.isError || !artistQuery.data) {
    return (
      <ArtistProfileErrorState
        topInset={insets.top}
        onBackPress={handleBackPress}
        onRetryPress={() => {
          triggerSelectionHaptic();
          void artistQuery.refetch();
        }}
      />
    );
  }

  const artistProfile = artistQuery.data;
  const availableTabs =
    artistProfile.tabs.length > 0 ? artistProfile.tabs : [DEFAULT_TAB_LABEL];
  const activeTabName =
    selectedTabName && availableTabs.includes(selectedTabName)
      ? selectedTabName
      : availableTabs[0];

  const handleFollowPress = () => {
    triggerImpactHaptic();
    followMutation.mutate();
  };

  const handleShufflePress = () => {
    triggerSelectionHaptic();
    playbackMutation.mutate({
      shuffleEnabled: !artistProfile.playback.shuffleEnabled,
    });
  };

  const handlePlayPress = () => {
    triggerImpactHaptic();
    const targetTrackId =
      artistProfile.playback.activeTrackId ??
      artistProfile.popularTracks[0]?.id ??
      null;

    playbackMutation.mutate({
      trackId: targetTrackId,
      isPlaying: !artistProfile.playback.isPlaying,
    });
  };

  const handleTrackPress = (popularTrack: ArtistPopularTrack) => {
    triggerImpactHaptic();
    const isActiveTrack =
      artistProfile.playback.activeTrackId === popularTrack.id;

    if (isActiveTrack && artistProfile.playback.isPlaying) {
      playbackMutation.mutate({
        trackId: popularTrack.id,
        isPlaying: false,
      });
      return;
    }

    playbackMutation.mutate({
      trackId: popularTrack.id,
      isPlaying: true,
    });
  };

  const handleClipPreviewPress = (artistClip?: ArtistClip) => {
    triggerSelectionHaptic();
    const targetClip = artistClip ?? artistProfile.clips[0];
    const clipTitle = targetClip?.title ?? `${artistProfile.name} Clip`;
    const clipDuration = targetClip?.durationLabel ?? '0:30';

    Alert.alert(clipTitle, `Clip preview • ${clipDuration}`);
  };

  const handleHeaderMenuPress = () => {
    triggerSelectionHaptic();
    const followActionLabel = artistProfile.isFollowing ? 'Unfollow' : 'Follow';

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: artistProfile.name,
          options: [followActionLabel, 'Share Artist', 'Cancel'],
          cancelButtonIndex: 2,
        },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            handleFollowPress();
            return;
          }

          if (buttonIndex === 1) {
            Alert.alert(
              'Share Artist',
              `Share ${artistProfile.name} with friends.`,
            );
          }
        },
      );
      return;
    }

    Alert.alert(artistProfile.name, undefined, [
      { text: followActionLabel, onPress: handleFollowPress },
      {
        text: 'Share Artist',
        onPress: () => {
          Alert.alert(
            'Share Artist',
            `Share ${artistProfile.name} with friends.`,
          );
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleTrackMenuPress = (popularTrack: ArtistPopularTrack) => {
    triggerSelectionHaptic();
    const saveActionLabel = popularTrack.isSaved
      ? 'Remove from Library'
      : 'Save to Library';

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: popularTrack.title,
          options: [saveActionLabel, 'Cancel'],
          cancelButtonIndex: 1,
        },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            triggerImpactHaptic();
            saveItemMutation.mutate(popularTrack.id);
          }
        },
      );
      return;
    }

    Alert.alert(popularTrack.title, undefined, [
      {
        text: saveActionLabel,
        onPress: () => {
          triggerImpactHaptic();
          saveItemMutation.mutate(popularTrack.id);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleEventSavePress = (artistEvent: ArtistEventItem) => {
    triggerImpactHaptic();
    saveItemMutation.mutate(artistEvent.id);
  };

  const handleTabSelect = (tabName: string) => {
    triggerSelectionHaptic();
    setSelectedTabName(tabName);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ArtistHeroSection
          artistName={artistProfile.name}
          heroImageKey={artistProfile.heroImageKey}
          topInset={insets.top}
          onBackPress={handleBackPress}
        />

        <ArtistControlsSection
          artistName={artistProfile.name}
          monthlyListenersLabel={artistProfile.monthlyListenersLabel}
          clipPreviewImageKey={artistProfile.clipPreviewImageKey}
          isFollowing={artistProfile.isFollowing}
          isPlaying={artistProfile.playback.isPlaying}
          isShuffleEnabled={artistProfile.playback.shuffleEnabled}
          onClipPreviewPress={() => handleClipPreviewPress()}
          onFollowPress={handleFollowPress}
          onHeaderMenuPress={handleHeaderMenuPress}
          onShufflePress={handleShufflePress}
          onPlayPress={handlePlayPress}
        />

        <ArtistTabBar
          tabNames={availableTabs}
          activeTabName={activeTabName}
          onSelectTab={handleTabSelect}
        />

        {activeTabName === 'Music' ? (
          <PopularTracksSection
            popularTracks={artistProfile.popularTracks}
            activeTrackId={artistProfile.playback.activeTrackId}
            onTrackPress={handleTrackPress}
            onTrackMenuPress={handleTrackMenuPress}
          />
        ) : null}

        {activeTabName === 'Clips' ? (
          <ArtistClipsSection
            artistClips={artistProfile.clips}
            onClipPress={handleClipPreviewPress}
          />
        ) : null}

        {activeTabName === 'Events' ? (
          <ArtistEventsSection
            artistEvents={artistProfile.events}
            onToggleSave={handleEventSavePress}
          />
        ) : null}

        {activeTabName === 'Merch' ? (
          <ArtistMerchSection artistMerchItems={artistProfile.merch} />
        ) : null}
      </ScrollView>
    </View>
  );
}

interface ArtistHeroSectionProps {
  artistName: string;
  heroImageKey: ArtistProfileResponse['heroImageKey'];
  topInset: number;
  onBackPress: () => void;
}

function ArtistHeroSection({
  artistName,
  heroImageKey,
  topInset,
  onBackPress,
}: ArtistHeroSectionProps) {
  return (
    <View style={styles.heroContainer}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

      <LinearGradient
        colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.35)', '#111111']}
        locations={[0.45, 0.78, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Pressable
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={10}
        onPress={onBackPress}
        style={({ pressed }) => [
          styles.backButton,
          { top: topInset + 8 },
          pressed && styles.pressedOpacity,
        ]}
      >
        <SymbolView
          name="chevron.left"
          size={22}
          tintColor={colors.textPrimary}
        />
      </Pressable>

      <Text style={styles.heroArtistName} numberOfLines={2}>
        {artistName}
      </Text>
    </View>
  );
}

interface ArtistControlsSectionProps {
  artistName: string;
  monthlyListenersLabel: string;
  clipPreviewImageKey: ArtistProfileResponse['clipPreviewImageKey'];
  isFollowing: boolean;
  isPlaying: boolean;
  isShuffleEnabled: boolean;
  onClipPreviewPress: () => void;
  onFollowPress: () => void;
  onHeaderMenuPress: () => void;
  onShufflePress: () => void;
  onPlayPress: () => void;
}

function ArtistControlsSection({
  artistName,
  monthlyListenersLabel,
  clipPreviewImageKey,
  isFollowing,
  isPlaying,
  isShuffleEnabled,
  onClipPreviewPress,
  onFollowPress,
  onHeaderMenuPress,
  onShufflePress,
  onPlayPress,
}: ArtistControlsSectionProps) {
  return (
    <View style={styles.controlsSection}>
      <Text style={styles.monthlyListenersText}>{monthlyListenersLabel}</Text>

      <View style={styles.controlsRow}>
        <View style={styles.controlsLeftGroup}>
          <Pressable
            testID="artist-clip-preview"
            accessibilityRole="button"
            accessibilityLabel="Preview artist clip"
            hitSlop={8}
            onPress={onClipPreviewPress}
            style={({ pressed }) => [
              styles.clipPreviewButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[clipPreviewImageKey]}
              style={styles.clipPreviewImage}
              contentFit="cover"
            />
          </Pressable>

          <Pressable
            testID="artist-follow-button"
            accessibilityRole="button"
            accessibilityState={{ selected: isFollowing }}
            hitSlop={6}
            onPress={onFollowPress}
            style={({ pressed }) => [
              styles.followPill,
              isFollowing && styles.followPillActive,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Text style={styles.followPillText}>
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          </Pressable>

          <Pressable
            testID="artist-header-menu"
            accessibilityRole="button"
            accessibilityLabel={`More options for ${artistName}`}
            hitSlop={12}
            onPress={onHeaderMenuPress}
            style={({ pressed }) => [
              styles.iconActionButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <SymbolView
              name="ellipsis"
              size={20}
              tintColor={colors.textSecondary}
            />
          </Pressable>
        </View>

        <View style={styles.controlsRightGroup}>
          <Pressable
            testID="artist-shuffle-button"
            accessibilityRole="button"
            accessibilityLabel="Shuffle playback"
            accessibilityState={{ selected: isShuffleEnabled }}
            hitSlop={11}
            onPress={onShufflePress}
            style={({ pressed }) => [
              styles.shuffleButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <SymbolView
              name="shuffle"
              size={22}
              tintColor={
                isShuffleEnabled ? colors.accentBright : colors.textSecondary
              }
            />
            {isShuffleEnabled ? <View style={styles.shuffleActiveDot} /> : null}
          </Pressable>

          <Pressable
            testID="artist-play-button"
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{ selected: isPlaying }}
            onPress={onPlayPress}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
            ]}
          >
            <SymbolView
              name={isPlaying ? 'pause.fill' : 'play.fill'}
              size={20}
              tintColor={colors.artistBackground}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

interface ArtistTabBarProps {
  tabNames: string[];
  activeTabName: string;
  onSelectTab: (tabName: string) => void;
}

function ArtistTabBar({
  tabNames,
  activeTabName,
  onSelectTab,
}: ArtistTabBarProps) {
  return (
    <View style={styles.tabBar} accessibilityRole="tablist">
      {tabNames.map((tabName) => {
        const isActive = tabName === activeTabName;

        return (
          <Pressable
            key={tabName}
            testID={`artist-tab-${tabName.toLowerCase()}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            hitSlop={6}
            onPress={() => onSelectTab(tabName)}
            style={({ pressed }) => [
              styles.tabItem,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                isActive ? styles.tabLabelActive : styles.tabLabelInactive,
              ]}
            >
              {tabName}
            </Text>
            <View
              style={[
                styles.tabIndicator,
                isActive ? styles.tabIndicatorActive : styles.tabIndicatorHidden,
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

interface PopularTracksSectionProps {
  popularTracks: ArtistPopularTrack[];
  activeTrackId: string | null;
  onTrackPress: (popularTrack: ArtistPopularTrack) => void;
  onTrackMenuPress: (popularTrack: ArtistPopularTrack) => void;
}

function PopularTracksSection({
  popularTracks,
  activeTrackId,
  onTrackPress,
  onTrackMenuPress,
}: PopularTracksSectionProps) {
  return (
    <View>
      <Text style={styles.sectionHeading}>Popular</Text>

      {popularTracks.map((popularTrack) => {
        const isActiveTrack = activeTrackId === popularTrack.id;

        return (
          <View key={popularTrack.id} style={styles.trackRowContainer}>
            <Pressable
              testID={`popular-track-${popularTrack.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isActiveTrack }}
              onPress={() => onTrackPress(popularTrack)}
              style={({ pressed }) => [
                styles.trackRowMain,
                pressed && styles.pressedRow,
              ]}
            >
              <Text
                style={[
                  styles.trackRankText,
                  isActiveTrack && styles.activeAccentText,
                ]}
              >
                {popularTrack.rank}
              </Text>

              <Image
                source={IMAGE_ASSETS[popularTrack.imageKey]}
                style={styles.trackCover}
                contentFit="cover"
              />

              <View style={styles.trackMeta}>
                <Text
                  style={[
                    styles.trackTitle,
                    isActiveTrack && styles.activeAccentText,
                  ]}
                  numberOfLines={1}
                >
                  {popularTrack.title}
                </Text>

                <View style={styles.trackPlayCountRow}>
                  {popularTrack.hasVideo ? (
                    <SymbolView
                      name="play.rectangle"
                      size={13}
                      tintColor={colors.textSecondary}
                    />
                  ) : null}

                  <Text style={styles.trackPlayCountText} numberOfLines={1}>
                    {popularTrack.hasVideo
                      ? `Video • ${popularTrack.playCountDisplay}`
                      : popularTrack.playCountDisplay}
                  </Text>
                </View>
              </View>
            </Pressable>

            <Pressable
              testID={`track-menu-${popularTrack.id}`}
              accessibilityRole="button"
              accessibilityLabel={`More options for ${popularTrack.title}`}
              hitSlop={12}
              onPress={() => onTrackMenuPress(popularTrack)}
              style={({ pressed }) => [
                styles.trackMenuButton,
                pressed && styles.pressedOpacity,
              ]}
            >
              <SymbolView
                name="ellipsis"
                size={18}
                tintColor={colors.textSecondary}
              />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

interface ArtistClipsSectionProps {
  artistClips: ArtistClip[];
  onClipPress: (artistClip: ArtistClip) => void;
}

function ArtistClipsSection({
  artistClips,
  onClipPress,
}: ArtistClipsSectionProps) {
  return (
    <View>
      <Text style={styles.sectionHeading}>Clips</Text>

      <View style={styles.clipsList}>
        {artistClips.map((artistClip) => (
          <Pressable
            key={artistClip.id}
            testID={`artist-clip-${artistClip.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${artistClip.title}, ${artistClip.durationLabel}`}
            onPress={() => onClipPress(artistClip)}
            style={({ pressed }) => [
              styles.clipCard,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[artistClip.imageKey]}
              style={styles.clipCardImage}
              contentFit="cover"
            />

            <View style={styles.clipCardMeta}>
              <Text style={styles.clipCardTitle} numberOfLines={2}>
                {artistClip.title}
              </Text>
              <Text style={styles.clipCardDuration}>
                {artistClip.durationLabel}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

interface ArtistEventsSectionProps {
  artistEvents: ArtistEventItem[];
  onToggleSave: (artistEvent: ArtistEventItem) => void;
}

function ArtistEventsSection({
  artistEvents,
  onToggleSave,
}: ArtistEventsSectionProps) {
  return (
    <View>
      <Text style={styles.sectionHeading}>Upcoming Events</Text>

      <View style={styles.eventsList}>
        {artistEvents.map((artistEvent) => (
          <View key={artistEvent.id} style={styles.eventRow}>
            <View style={styles.eventCalendarBadge}>
              <Text style={styles.eventMonthText}>{artistEvent.monthShort}</Text>
              <Text style={styles.eventDayText}>{artistEvent.dayOfMonth}</Text>
            </View>

            <View style={styles.eventMeta}>
              <Text style={styles.eventTitle} numberOfLines={1}>
                {artistEvent.title}
              </Text>
              <Text style={styles.eventSubtitle} numberOfLines={1}>
                {artistEvent.subtitle}
              </Text>
            </View>

            <Pressable
              testID={`artist-event-save-${artistEvent.id}`}
              accessibilityRole="button"
              accessibilityLabel={
                artistEvent.isSaved
                  ? `Remove ${artistEvent.title} from saved events`
                  : `Save ${artistEvent.title}`
              }
              accessibilityState={{ selected: artistEvent.isSaved }}
              hitSlop={11}
              onPress={() => onToggleSave(artistEvent)}
              style={({ pressed }) => [
                styles.eventSaveButton,
                pressed && styles.pressedOpacity,
              ]}
            >
              <SymbolView
                name={
                  artistEvent.isSaved ? 'checkmark.circle.fill' : 'plus.circle'
                }
                size={22}
                tintColor={
                  artistEvent.isSaved
                    ? colors.accentBright
                    : colors.textSecondary
                }
              />
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

interface ArtistMerchSectionProps {
  artistMerchItems: ArtistMerchItem[];
}

function ArtistMerchSection({ artistMerchItems }: ArtistMerchSectionProps) {
  return (
    <View>
      <Text style={styles.sectionHeading}>Merch</Text>

      <View style={styles.merchList}>
        {artistMerchItems.map((merchItem) => (
          <View
            key={merchItem.id}
            testID={`artist-merch-${merchItem.id}`}
            style={styles.merchCard}
          >
            <Image
              source={IMAGE_ASSETS[merchItem.imageKey]}
              style={styles.merchImage}
              contentFit="cover"
            />

            <View style={styles.merchMeta}>
              <Text style={styles.merchTitle} numberOfLines={2}>
                {merchItem.title}
              </Text>
              <Text style={styles.merchPrice}>{merchItem.priceDisplay}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

interface ArtistProfileErrorStateProps {
  topInset: number;
  onBackPress: () => void;
  onRetryPress: () => void;
}

function ArtistProfileErrorState({
  topInset,
  onBackPress,
  onRetryPress,
}: ArtistProfileErrorStateProps) {
  return (
    <View style={styles.screen}>
      <Pressable
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={10}
        onPress={onBackPress}
        style={({ pressed }) => [
          styles.backButton,
          { top: topInset + 8 },
          pressed && styles.pressedOpacity,
        ]}
      >
        <SymbolView
          name="chevron.left"
          size={22}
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
          onPress={onRetryPress}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressedOpacity,
          ]}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </Pressable>
      </View>
    </View>
  );
}

function triggerSelectionHaptic() {
  void Haptics.selectionAsync().catch(() => {
    // Ignore unsupported haptic environments.
  });
}

function triggerImpactHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
    // Ignore unsupported haptic environments.
  });
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  scrollContent: {
    paddingBottom: 108,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  heroContainer: {
    height: 321,
    width: '100%',
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 36,
    height: 36,
    justifyContent: 'center',
    zIndex: 2,
  },
  heroArtistName: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 6,
    fontSize: 44,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -1.0,
  },
  controlsSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  monthlyListenersText: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlsLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  clipPreviewButton: {
    width: 32,
    height: 40,
    borderRadius: 6,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  clipPreviewImage: {
    width: '100%',
    height: '100%',
  },
  followPill: {
    height: 32,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  followPillActive: {
    borderColor: colors.accentBright,
  },
  followPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  iconActionButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  shuffleButton: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  shuffleActiveDot: {
    position: 'absolute',
    bottom: -7,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accentBright,
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: colors.accentBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    backgroundColor: colors.accentPressed,
  },
  tabBar: {
    marginTop: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 24,
  },
  tabItem: {
    paddingVertical: 6,
  },
  tabLabel: {
    fontSize: 15,
  },
  tabLabelActive: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tabLabelInactive: {
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabIndicator: {
    height: 2.5,
    marginTop: 6,
    borderRadius: 2,
    borderCurve: 'continuous',
  },
  tabIndicatorActive: {
    backgroundColor: colors.accentBright,
  },
  tabIndicatorHidden: {
    backgroundColor: 'transparent',
  },
  sectionHeading: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 10,
  },
  trackRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  trackRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 7,
  },
  trackRankText: {
    width: 18,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  trackCover: {
    width: 50,
    height: 50,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  trackMeta: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  trackPlayCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trackPlayCountText: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  trackMenuButton: {
    paddingLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeAccentText: {
    color: colors.accentBright,
  },
  clipsList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  clipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  clipCardImage: {
    width: 64,
    height: 80,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  clipCardMeta: {
    flex: 1,
    gap: 4,
  },
  clipCardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  clipCardDuration: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  eventsList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  eventCalendarBadge: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMonthText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  eventDayText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  eventMeta: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  eventSubtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  eventSaveButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  merchList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  merchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  merchImage: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  merchMeta: {
    flex: 1,
    gap: 4,
  },
  merchTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  merchPrice: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  errorSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.accentBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.artistBackground,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
  pressedRow: {
    opacity: 0.78,
  },
});
