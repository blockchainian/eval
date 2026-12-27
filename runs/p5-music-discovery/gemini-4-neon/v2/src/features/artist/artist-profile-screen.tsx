import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowButton } from '@/components/ui/follow-button';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import {
  useArtistProfileQuery,
  useToggleArtistFollowMutation,
  useToggleSavedItemMutation,
  useUpdatePlaybackStateMutation,
} from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  showNativeActionSheet,
  triggerLightImpactHaptic,
  triggerSelectionHaptic,
} from '@/lib/ui/native-actions';
import { colors, layout, radius, spacing } from '@/theme/tokens';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

export interface ArtistProfileScreenProps {
  slug: string;
}

type ArtistSectionItem =
  | { kind: 'track'; track: ArtistPopularTrack }
  | { kind: 'clip'; clip: ArtistClip }
  | { kind: 'event'; event: ArtistEventItem }
  | { kind: 'merch'; merchItem: ArtistMerchItem };

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<string>('Music');

  const {
    data: artist,
    isLoading,
    isError,
    refetch,
  } = useArtistProfileQuery(slug);

  const followMutation = useToggleArtistFollowMutation();
  const savedItemMutation = useToggleSavedItemMutation();
  const playbackMutation = useUpdatePlaybackStateMutation(slug);

  const handleBackPress = () => {
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <BackButton topInset={insets.top} onPress={handleBackPress} />
        <View style={styles.stateContainer}>
          <ActivityIndicator
            testID="artist-loading-indicator"
            size="large"
            color={colors.accent}
          />
        </View>
      </View>
    );
  }

  if (isError || !artist) {
    return (
      <View style={styles.screen}>
        <BackButton topInset={insets.top} onPress={handleBackPress} />
        <View style={styles.stateContainer}>
          <Text style={styles.errorText}>Unable to load artist profile.</Text>
          <Pressable
            testID="artist-retry-button"
            onPress={() => {
              triggerSelectionHaptic();
              void refetch();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading artist profile"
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

  const resolvedTab = artist.tabs.includes(activeTab)
    ? activeTab
    : (artist.tabs[0] ?? 'Music');

  const sectionItems = buildArtistSectionItems(artist, resolvedTab);
  const sectionHeading = resolveSectionHeading(resolvedTab);

  const handleToggleFollow = () => {
    followMutation.mutate({ slug: artist.slug });
  };

  const handleClipPreviewPress = () => {
    triggerSelectionHaptic();
    const featuredClip = artist.clips[0];
    if (featuredClip) {
      Alert.alert(
        featuredClip.title,
        `Clip preview (${featuredClip.durationLabel})`,
      );
    } else {
      Alert.alert(`${artist.name} Clips`, 'Preview unavailable.');
    }
  };

  const handleHeaderOverflowPress = () => {
    triggerSelectionHaptic();
    showNativeActionSheet(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onPress: handleToggleFollow,
      },
      {
        label: 'Share Artist',
        onPress: () => {
          Alert.alert('Share Artist', `Share ${artist.name}`);
        },
      },
    ]);
  };

  const handleToggleShuffle = () => {
    triggerSelectionHaptic();
    playbackMutation.mutate({
      shuffleEnabled: !artist.playback.shuffleEnabled,
    });
  };

  const handleTogglePlay = () => {
    triggerLightImpactHaptic();
    if (artist.playback.isPlaying) {
      playbackMutation.mutate({
        trackId: artist.playback.activeTrackId,
        isPlaying: false,
      });
      return;
    }

    const nextTrackId =
      artist.playback.activeTrackId ?? artist.popularTracks[0]?.id ?? null;
    playbackMutation.mutate({
      trackId: nextTrackId,
      isPlaying: true,
    });
  };

  const handleSelectTrack = (track: ArtistPopularTrack) => {
    triggerSelectionHaptic();
    if (artist.playback.activeTrackId === track.id) {
      playbackMutation.mutate({
        trackId: track.id,
        isPlaying: !artist.playback.isPlaying,
      });
    } else {
      playbackMutation.mutate({
        trackId: track.id,
        isPlaying: true,
      });
    }
  };

  const handleTrackOverflowPress = (track: ArtistPopularTrack) => {
    triggerSelectionHaptic();
    showNativeActionSheet(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          savedItemMutation.mutate({ itemId: track.id });
        },
      },
    ]);
  };

  const handleClipPress = (clip: ArtistClip) => {
    triggerSelectionHaptic();
    Alert.alert(clip.title, `Clip preview (${clip.durationLabel})`);
  };

  const handleToggleEventSaved = (eventId: string) => {
    savedItemMutation.mutate({ itemId: eventId });
  };

  const handleMerchPress = (merchItem: ArtistMerchItem) => {
    triggerSelectionHaptic();
    Alert.alert(merchItem.title, `Price: ${merchItem.priceDisplay}`);
  };

  const renderSectionItem = ({ item }: ListRenderItemInfo<ArtistSectionItem>) => {
    if (item.kind === 'track') {
      return (
        <PopularTrackRow
          track={item.track}
          isActiveTrack={artist.playback.activeTrackId === item.track.id}
          onPress={() => handleSelectTrack(item.track)}
          onOverflowPress={() => handleTrackOverflowPress(item.track)}
        />
      );
    }

    if (item.kind === 'clip') {
      return (
        <ArtistClipRow
          clip={item.clip}
          onPress={() => handleClipPress(item.clip)}
        />
      );
    }

    if (item.kind === 'event') {
      return (
        <ArtistEventRow
          event={item.event}
          isSaving={savedItemMutation.isPending}
          onToggleSave={() => handleToggleEventSaved(item.event.id)}
        />
      );
    }

    return (
      <ArtistMerchRow
        merchItem={item.merchItem}
        onPress={() => handleMerchPress(item.merchItem)}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <FlatList
        testID="artist-profile-list"
        data={sectionItems}
        keyExtractor={extractSectionItemKey}
        renderItem={renderSectionItem}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <ArtistHeroHeader
              artist={artist}
              topInset={insets.top}
              onBackPress={handleBackPress}
            />

            <ArtistActionControls
              artist={artist}
              isFollowPending={followMutation.isPending}
              onClipPreviewPress={handleClipPreviewPress}
              onFollowPress={handleToggleFollow}
              onOverflowPress={handleHeaderOverflowPress}
              onShufflePress={handleToggleShuffle}
              onPlayPress={handleTogglePlay}
            />

            <ArtistTabBar
              tabs={artist.tabs}
              activeTab={resolvedTab}
              onSelectTab={(tab) => {
                triggerSelectionHaptic();
                setActiveTab(tab);
              }}
            />

            <Text style={styles.sectionTitle}>{sectionHeading}</Text>
          </View>
        }
      />
    </View>
  );
}

interface BackButtonProps {
  topInset: number;
  onPress: () => void;
}

function BackButton({ topInset, onPress }: BackButtonProps) {
  return (
    <Pressable
      testID="artist-back-button"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={({ pressed }) => [
        styles.backButton,
        { top: topInset + 6 },
        pressed && styles.pressedOpacity,
      ]}
    >
      <SymbolView
        name="chevron.left"
        size={22}
        tintColor={colors.white}
        weight="medium"
      />
    </Pressable>
  );
}

interface ArtistHeroHeaderProps {
  artist: ArtistProfileResponse;
  topInset: number;
  onBackPress: () => void;
}

function ArtistHeroHeader({
  artist,
  topInset,
  onBackPress,
}: ArtistHeroHeaderProps) {
  return (
    <View style={styles.heroContainer}>
      <Image
        source={IMAGE_ASSETS[artist.heroImageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />

      <LinearGradient
        colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.35)', '#111111']}
        locations={[0.4, 0.78, 1]}
        style={StyleSheet.absoluteFill}
      />

      <BackButton topInset={topInset} onPress={onBackPress} />

      <Text style={styles.heroArtistName} numberOfLines={2}>
        {artist.name}
      </Text>
    </View>
  );
}

interface ArtistActionControlsProps {
  artist: ArtistProfileResponse;
  isFollowPending: boolean;
  onClipPreviewPress: () => void;
  onFollowPress: () => void;
  onOverflowPress: () => void;
  onShufflePress: () => void;
  onPlayPress: () => void;
}

function ArtistActionControls({
  artist,
  isFollowPending,
  onClipPreviewPress,
  onFollowPress,
  onOverflowPress,
  onShufflePress,
  onPlayPress,
}: ArtistActionControlsProps) {
  const { isPlaying, shuffleEnabled } = artist.playback;

  return (
    <View style={styles.controlsSection}>
      <Text style={styles.monthlyListenersText}>
        {artist.monthlyListenersLabel}
      </Text>

      <View style={styles.controlsRow}>
        <View style={styles.controlsLeftGroup}>
          <Pressable
            testID="artist-clip-preview"
            onPress={onClipPreviewPress}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Preview artist clip"
            style={({ pressed }) => [
              styles.clipPreviewFrame,
              pressed && styles.pressedScale,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
          </Pressable>

          <FollowButton
            testID="artist-follow-button"
            isFollowing={artist.isFollowing}
            artistName={artist.name}
            disabled={isFollowPending}
            onPress={onFollowPress}
          />

          <Pressable
            testID="artist-header-overflow"
            onPress={onOverflowPress}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${artist.name}`}
            style={({ pressed }) => [
              styles.iconTouchTarget,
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
            onPress={onShufflePress}
            accessibilityRole="button"
            accessibilityLabel="Shuffle"
            accessibilityState={{ selected: shuffleEnabled }}
            style={({ pressed }) => [
              styles.iconTouchTarget,
              pressed && styles.pressedOpacity,
            ]}
          >
            <SymbolView
              name="shuffle"
              size={22}
              tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
            />
            {shuffleEnabled ? <View style={styles.shuffleActiveDot} /> : null}
          </Pressable>

          <Pressable
            testID="artist-play-button"
            onPress={onPlayPress}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{ selected: isPlaying }}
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
  tabs: string[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

function ArtistTabBar({ tabs, activeTab, onSelectTab }: ArtistTabBarProps) {
  return (
    <View style={styles.tabRow} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <Pressable
            key={tab}
            testID={`artist-tab-${tab.toLowerCase()}`}
            onPress={() => onSelectTab(tab)}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isActive }}
            style={({ pressed }) => [
              styles.tabButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                isActive ? styles.tabLabelActive : styles.tabLabelInactive,
              ]}
            >
              {tab}
            </Text>
            <View
              style={[
                styles.tabIndicator,
                isActive && styles.tabIndicatorActive,
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActiveTrack: boolean;
  onPress: () => void;
  onOverflowPress: () => void;
}

function PopularTrackRow({
  track,
  isActiveTrack,
  onPress,
  onOverflowPress,
}: PopularTrackRowProps) {
  return (
    <Pressable
      testID={`popular-track-${track.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays`}
      accessibilityState={{ selected: isActiveTrack }}
      style={({ pressed }) => [
        styles.trackRow,
        pressed && styles.rowPressed,
      ]}
    >
      <Text
        style={[styles.trackRank, isActiveTrack && styles.activeTrackAccent]}
      >
        {track.rank}
      </Text>

      <Image
        source={IMAGE_ASSETS[track.imageKey]}
        contentFit="cover"
        style={styles.trackCover}
      />

      <View style={styles.trackMiddle}>
        <Text
          style={[styles.trackTitle, isActiveTrack && styles.activeTrackAccent]}
          numberOfLines={1}
        >
          {track.title}
        </Text>

        <View style={styles.trackSubtitleRow}>
          {track.hasVideo ? (
            <>
              <SymbolView
                name="play.rectangle"
                size={13}
                tintColor={colors.textSecondary}
              />
              <Text style={styles.trackVideoPrefix}>Video • </Text>
            </>
          ) : null}
          <Text style={styles.trackPlayCount}>{track.playCountDisplay}</Text>
        </View>
      </View>

      <View style={styles.trackTrailing}>
        {track.isSaved ? (
          <View
            testID={`track-saved-badge-${track.id}`}
            accessibilityLabel="Saved to Library"
            style={styles.savedBadge}
          >
            <SymbolView
              name="checkmark.circle.fill"
              size={16}
              tintColor={colors.accent}
            />
          </View>
        ) : null}

        <Pressable
          testID={`track-overflow-${track.id}`}
          onPress={(event) => {
            event.stopPropagation?.();
            onOverflowPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={`More options for ${track.title}`}
          style={({ pressed }) => [
            styles.iconTouchTarget,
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
    </Pressable>
  );
}

interface ArtistClipRowProps {
  clip: ArtistClip;
  onPress: () => void;
}

function ArtistClipRow({ clip, onPress }: ArtistClipRowProps) {
  return (
    <Pressable
      testID={`artist-clip-${clip.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      style={({ pressed }) => [styles.clipRow, pressed && styles.rowPressed]}
    >
      <Image
        source={IMAGE_ASSETS[clip.imageKey]}
        contentFit="cover"
        style={styles.clipThumbnail}
      />

      <View style={styles.rowTextColumn}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {clip.title}
        </Text>
        <Text style={styles.tabularSubtitle}>{clip.durationLabel}</Text>
      </View>
    </Pressable>
  );
}

interface ArtistEventRowProps {
  event: ArtistEventItem;
  isSaving: boolean;
  onToggleSave: () => void;
}

function ArtistEventRow({
  event,
  isSaving,
  onToggleSave,
}: ArtistEventRowProps) {
  return (
    <View testID={`artist-event-${event.id}`} style={styles.eventRow}>
      <View style={styles.eventDateBox}>
        <Text style={styles.eventMonth}>{event.monthShort}</Text>
        <Text style={styles.eventDay}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.rowTextColumn}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {event.venue}
        </Text>
      </View>

      <SaveToggleButton
        testID={`artist-event-save-${event.id}`}
        isSaved={event.isSaved}
        itemTitle={event.title}
        disabled={isSaving}
        onPress={onToggleSave}
      />
    </View>
  );
}

interface ArtistMerchRowProps {
  merchItem: ArtistMerchItem;
  onPress: () => void;
}

function ArtistMerchRow({ merchItem, onPress }: ArtistMerchRowProps) {
  return (
    <Pressable
      testID={`artist-merch-${merchItem.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
      style={({ pressed }) => [styles.merchRow, pressed && styles.rowPressed]}
    >
      <Image
        source={IMAGE_ASSETS[merchItem.imageKey]}
        contentFit="cover"
        style={styles.merchImage}
      />

      <View style={styles.rowTextColumn}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {merchItem.title}
        </Text>
        <Text style={styles.tabularSubtitle}>{merchItem.priceDisplay}</Text>
      </View>
    </Pressable>
  );
}

function buildArtistSectionItems(
  artist: ArtistProfileResponse,
  activeTab: string,
): ArtistSectionItem[] {
  const normalizedTab = activeTab.toLowerCase();

  if (normalizedTab === 'clips') {
    return artist.clips.map((clip) => ({ kind: 'clip', clip }));
  }

  if (normalizedTab === 'events') {
    return artist.events.map((event) => ({ kind: 'event', event }));
  }

  if (normalizedTab === 'merch') {
    return artist.merch.map((merchItem) => ({ kind: 'merch', merchItem }));
  }

  return artist.popularTracks.map((track) => ({ kind: 'track', track }));
}

function resolveSectionHeading(activeTab: string): string {
  if (activeTab.toLowerCase() === 'music') {
    return 'Popular';
  }

  return activeTab;
}

function extractSectionItemKey(item: ArtistSectionItem): string {
  if (item.kind === 'track') {
    return `track-${item.track.id}`;
  }

  if (item.kind === 'clip') {
    return `clip-${item.clip.id}`;
  }

  if (item.kind === 'event') {
    return `event-${item.event.id}`;
  }

  return `merch-${item.merchItem.id}`;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  listContent: {
    paddingBottom: layout.tabBarClearance,
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  errorText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  retryButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.artistBackground,
    fontSize: 15,
    fontWeight: '700',
  },
  heroContainer: {
    height: 318,
    width: '100%',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  backButton: {
    position: 'absolute',
    left: 8,
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  heroArtistName: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 8,
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1.0,
    color: colors.white,
  },
  controlsSection: {
    paddingHorizontal: spacing.lg,
  },
  monthlyListenersText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    marginTop: spacing.sm,
  },
  controlsRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlsLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  controlsRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clipPreviewFrame: {
    width: 32,
    height: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.white,
    overflow: 'hidden',
  },
  iconTouchTarget: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleActiveDot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    backgroundColor: colors.accentPressed,
    transform: [{ scale: 0.95 }],
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    marginTop: 18,
    gap: 24,
  },
  tabButton: {
    minHeight: 40,
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 15,
  },
  tabLabelActive: {
    color: colors.white,
    fontWeight: '600',
  },
  tabLabelInactive: {
    color: colors.textSecondary,
    fontWeight: '500',
  },
  tabIndicator: {
    height: 2,
    marginTop: 8,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  tabIndicatorActive: {
    backgroundColor: colors.accent,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.white,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  trackRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  trackRank: {
    width: 26,
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    color: colors.white,
  },
  trackCover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  trackMiddle: {
    flex: 1,
    marginLeft: spacing.md,
  },
  trackTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.white,
  },
  activeTrackAccent: {
    color: colors.accent,
  },
  trackSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  trackVideoPrefix: {
    fontSize: 13,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  trackPlayCount: {
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  trackTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  savedBadge: {
    marginRight: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  clipThumbnail: {
    width: 80,
    height: 104,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  eventRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventDateBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMonth: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  eventDay: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
    fontVariant: ['tabular-nums'],
    lineHeight: 20,
  },
  merchRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
  },
  merchImage: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  rowTextColumn: {
    flex: 1,
    marginLeft: spacing.md,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  rowSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 3,
  },
  tabularSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    marginTop: 3,
  },
  pressedOpacity: {
    opacity: 0.7,
  },
  pressedScale: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
