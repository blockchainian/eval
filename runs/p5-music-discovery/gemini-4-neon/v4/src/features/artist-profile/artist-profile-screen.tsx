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
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventDateBadge } from '@/components/ui/event-date-badge';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import {
  useArtistProfileQuery,
  useToggleFollowMutation,
  useToggleSavedItemMutation,
  useUpdatePlaybackMutation,
} from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
} from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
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

function presentNativeActionMenu(
  title: string,
  actions: { label: string; onPress: () => void }[],
): void {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((action) => action.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        const chosenAction = actions[selectedIndex];
        if (chosenAction) {
          chosenAction.onPress();
        }
      },
    );
    return;
  }

  Alert.alert(title, undefined, [
    ...actions.map((action) => ({
      text: action.label,
      onPress: action.onPress,
    })),
    { text: 'Cancel', style: 'cancel' },
  ]);
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<string | null>(null);

  const { data: artist, isLoading, isError, refetch } =
    useArtistProfileQuery(slug);
  const toggleFollowMutation = useToggleFollowMutation();
  const toggleSavedMutation = useToggleSavedItemMutation();
  const updatePlaybackMutation = useUpdatePlaybackMutation(slug);

  const activeTab = selectedTab ?? artist?.tabs[0] ?? 'Music';

  const handleBackPress = () => {
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/search');
  };

  if (isLoading && !artist) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator
          testID="artist-profile-loading"
          color={colors.accent}
          size="large"
        />
      </View>
    );
  }

  if (isError || !artist) {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.errorTitle}>Unable to load artist profile.</Text>
        <Pressable
          testID="artist-profile-retry-button"
          accessibilityRole="button"
          accessibilityLabel="Retry loading artist profile"
          onPress={() => {
            void refetch();
          }}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressedOpacity,
          ]}
        >
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const { playback } = artist;

  const handleToggleFollow = () => {
    toggleFollowMutation.mutate({ slug: artist.slug });
  };

  const handleToggleShuffle = () => {
    triggerSelectionHaptic();
    updatePlaybackMutation.mutate({
      shuffleEnabled: !playback.shuffleEnabled,
    });
  };

  const handleTogglePlayPause = () => {
    triggerImpactHaptic();
    if (playback.isPlaying) {
      updatePlaybackMutation.mutate({ isPlaying: false });
      return;
    }

    const fallbackTrackId =
      playback.activeTrackId ?? artist.popularTracks[0]?.id ?? null;
    updatePlaybackMutation.mutate({
      trackId: fallbackTrackId,
      isPlaying: true,
    });
  };

  const handleTrackPress = (track: ArtistPopularTrack) => {
    triggerSelectionHaptic();
    if (playback.activeTrackId === track.id) {
      updatePlaybackMutation.mutate({
        trackId: track.id,
        isPlaying: !playback.isPlaying,
      });
      return;
    }

    updatePlaybackMutation.mutate({
      trackId: track.id,
      isPlaying: true,
    });
  };

  const handleHeaderOverflow = () => {
    triggerSelectionHaptic();
    presentNativeActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onPress: handleToggleFollow,
      },
      {
        label: 'Share Artist',
        onPress: () => {
          Alert.alert(artist.name, `Shared ${artist.name}`);
        },
      },
    ]);
  };

  const handleTrackOverflow = (track: ArtistPopularTrack) => {
    triggerSelectionHaptic();
    presentNativeActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          toggleSavedMutation.mutate({ itemId: track.id });
        },
      },
    ]);
  };

  const handleClipPreviewPress = () => {
    triggerSelectionHaptic();
    const firstClip = artist.clips[0];
    Alert.alert(
      firstClip?.title ?? `${artist.name} Clip`,
      firstClip
        ? `Clip preview (${firstClip.durationLabel})`
        : 'Artist clip preview',
    );
  };

  const headerComponent = (
    <ArtistProfileHeader
      artist={artist}
      activeTab={activeTab}
      topInset={insets.top}
      onBackPress={handleBackPress}
      onClipPreviewPress={handleClipPreviewPress}
      onToggleFollow={handleToggleFollow}
      onHeaderOverflowPress={handleHeaderOverflow}
      onToggleShuffle={handleToggleShuffle}
      onTogglePlayPause={handleTogglePlayPause}
      onSelectTab={(tabName) => {
        triggerSelectionHaptic();
        setSelectedTab(tabName);
      }}
    />
  );

  if (activeTab === 'Music') {
    return (
      <View style={styles.screen}>
        <FlatList
          testID="artist-popular-tracks-list"
          data={artist.popularTracks}
          keyExtractor={(track) => track.id}
          ListHeaderComponent={
            <>
              {headerComponent}
              <Text style={styles.popularHeading}>Popular</Text>
            </>
          }
          renderItem={({ item: track }) => {
            const isActiveTrack = playback.activeTrackId === track.id;
            return (
              <PopularTrackRow
                track={track}
                isActive={isActiveTrack}
                isPlaying={isActiveTrack && playback.isPlaying}
                onPress={() => handleTrackPress(track)}
                onOverflowPress={() => handleTrackOverflow(track)}
              />
            );
          }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      </View>
    );
  }

  if (activeTab === 'Clips') {
    return (
      <View style={styles.screen}>
        <FlatList
          testID="artist-clips-list"
          data={artist.clips}
          keyExtractor={(clip) => clip.id}
          ListHeaderComponent={headerComponent}
          renderItem={({ item: clip }) => (
            <ArtistClipRow
              clip={clip}
              onPress={() => {
                triggerSelectionHaptic();
                Alert.alert(clip.title, `Duration: ${clip.durationLabel}`);
              }}
            />
          )}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      </View>
    );
  }

  if (activeTab === 'Events') {
    return (
      <View style={styles.screen}>
        <FlatList
          testID="artist-events-list"
          data={artist.events}
          keyExtractor={(eventItem) => eventItem.id}
          ListHeaderComponent={headerComponent}
          renderItem={({ item: eventItem }) => (
            <ArtistEventRow
              eventItem={eventItem}
              onToggleSave={() => {
                toggleSavedMutation.mutate({ itemId: eventItem.id });
              }}
            />
          )}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        testID="artist-merch-list"
        data={artist.merch}
        keyExtractor={(merchItem) => merchItem.id}
        ListHeaderComponent={headerComponent}
        renderItem={({ item: merchItem }) => (
          <ArtistMerchRow
            merchItem={merchItem}
            onPress={() => {
              triggerSelectionHaptic();
              Alert.alert(merchItem.title, merchItem.priceDisplay);
            }}
          />
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

interface ArtistProfileHeaderProps {
  artist: ArtistProfileResponse;
  activeTab: string;
  topInset: number;
  onBackPress: () => void;
  onClipPreviewPress: () => void;
  onToggleFollow: () => void;
  onHeaderOverflowPress: () => void;
  onToggleShuffle: () => void;
  onTogglePlayPause: () => void;
  onSelectTab: (tabName: string) => void;
}

function ArtistProfileHeader({
  artist,
  activeTab,
  topInset,
  onBackPress,
  onClipPreviewPress,
  onToggleFollow,
  onHeaderOverflowPress,
  onToggleShuffle,
  onTogglePlayPause,
  onSelectTab,
}: ArtistProfileHeaderProps) {
  const { playback } = artist;

  return (
    <View>
      {/* Hero artwork with floating back button and artist name */}
      <View style={styles.heroContainer}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel={`${artist.name} hero image`}
        />
        <LinearGradient
          colors={[
            'rgba(17, 17, 17, 0.22)',
            'transparent',
            'rgba(17, 17, 17, 0.55)',
            colors.artistBackground,
          ]}
          locations={[0, 0.24, 0.78, 1]}
          style={StyleSheet.absoluteFill}
        />

        <Pressable
          testID="artist-back-button"
          onPress={onBackPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [
            styles.backButton,
            { top: topInset + 4 },
            pressed && styles.pressedOpacity,
          ]}
        >
          <SymbolView
            name="chevron.left"
            tintColor={colors.textPrimary}
            size={22}
            weight="semibold"
          />
        </Pressable>

        <Text style={styles.heroArtistName} accessibilityRole="header">
          {artist.name}
        </Text>
      </View>

      {/* Listener stats and action controls */}
      <View style={styles.metaContainer}>
        <Text style={styles.monthlyListenersText}>
          {artist.monthlyListenersLabel}
        </Text>

        <View style={styles.controlsRow}>
          <Pressable
            testID="artist-clip-preview-button"
            onPress={onClipPreviewPress}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Preview ${artist.name} clip`}
            style={({ pressed }) => [
              styles.clipThumbButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
              style={styles.clipThumbImage}
              contentFit="cover"
            />
          </Pressable>

          <View style={styles.followButtonWrapper}>
            <FollowPillButton
              testID="artist-follow-button"
              isFollowing={artist.isFollowing}
              artistName={artist.name}
              onPress={onToggleFollow}
            />
          </View>

          <Pressable
            testID="artist-header-overflow-button"
            onPress={onHeaderOverflowPress}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${artist.name}`}
            style={({ pressed }) => [
              styles.overflowIconButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={20}
            />
          </Pressable>

          <View style={styles.controlsSpacer} />

          <Pressable
            testID="artist-shuffle-button"
            onPress={onToggleShuffle}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Shuffle"
            accessibilityState={{ selected: playback.shuffleEnabled }}
            style={({ pressed }) => [
              styles.shuffleButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <SymbolView
              name="shuffle"
              tintColor={
                playback.shuffleEnabled ? colors.accent : colors.textSecondary
              }
              size={22}
            />
            {playback.shuffleEnabled ? <View style={styles.shuffleDot} /> : null}
          </Pressable>

          <Pressable
            testID="artist-play-button"
            onPress={onTogglePlayPause}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{ selected: playback.isPlaying }}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
            ]}
          >
            <SymbolView
              name={playback.isPlaying ? 'pause.fill' : 'play.fill'}
              tintColor={colors.artistBackground}
              size={20}
            />
          </Pressable>
        </View>

        {/* Artist section tabs */}
        <View style={styles.tabsRow} accessibilityRole="tablist">
          {artist.tabs.map((tabName) => {
            const isSelected = tabName === activeTab;
            return (
              <Pressable
                key={tabName}
                testID={`artist-tab-${tabName.toLowerCase()}`}
                onPress={() => onSelectTab(tabName)}
                hitSlop={8}
                accessibilityRole="tab"
                accessibilityLabel={tabName}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.tabItem,
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    isSelected && styles.tabLabelActive,
                  ]}
                >
                  {tabName}
                </Text>
                <View
                  style={[
                    styles.tabUnderline,
                    isSelected && styles.tabUnderlineActive,
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  isPlaying: boolean;
  onPress: () => void;
  onOverflowPress: () => void;
}

function PopularTrackRow({
  track,
  isActive,
  isPlaying,
  onPress,
  onOverflowPress,
}: PopularTrackRowProps) {
  return (
    <View style={styles.trackRow}>
      <Pressable
        testID={`artist-track-row-${track.id}`}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActive, busy: isPlaying }}
        style={({ pressed }) => [
          styles.trackMainPressable,
          pressed && styles.pressedOpacity,
        ]}
      >
        <Text style={styles.trackRank}>{track.rank}</Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.trackCover}
          contentFit="cover"
        />

        <View style={styles.trackTextColumn}>
          <Text
            style={[
              styles.trackTitle,
              isActive && styles.trackTitleActive,
            ]}
            numberOfLines={1}
          >
            {track.title}
          </Text>

          <View style={styles.trackSubtitleRow}>
            {track.hasVideo ? (
              <>
                <SymbolView
                  name="play.rectangle"
                  tintColor={colors.textSecondary}
                  size={13}
                />
                <Text style={styles.trackPlayCount} numberOfLines={1}>
                  {` Video • ${track.playCountDisplay}`}
                </Text>
              </>
            ) : (
              <Text style={styles.trackPlayCount} numberOfLines={1}>
                {track.playCountDisplay}
              </Text>
            )}
          </View>
        </View>
      </Pressable>

      <Pressable
        testID={`artist-track-overflow-${track.id}`}
        onPress={onOverflowPress}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
        style={({ pressed }) => [
          styles.rowOverflowButton,
          pressed && styles.pressedOpacity,
        ]}
      >
        <SymbolView
          name="ellipsis"
          tintColor={colors.textSecondary}
          size={18}
        />
      </Pressable>
    </View>
  );
}

function ArtistClipRow({
  clip,
  onPress,
}: {
  clip: ArtistClip;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={`artist-clip-row-${clip.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      style={({ pressed }) => [
        styles.sectionCardRow,
        pressed && styles.pressedOpacity,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[clip.imageKey]}
        style={styles.clipCardImage}
        contentFit="cover"
      />
      <View style={styles.sectionCardText}>
        <Text style={styles.sectionCardTitle} numberOfLines={2}>
          {clip.title}
        </Text>
        <Text style={styles.sectionCardSubtitle}>{clip.durationLabel}</Text>
      </View>
    </Pressable>
  );
}

function ArtistEventRow({
  eventItem,
  onToggleSave,
}: {
  eventItem: ArtistEventItem;
  onToggleSave: () => void;
}) {
  return (
    <View testID={`artist-event-row-${eventItem.id}`} style={styles.eventRow}>
      <EventDateBadge
        monthShort={eventItem.monthShort}
        dayOfMonth={eventItem.dayOfMonth}
      />

      <View style={styles.eventTextColumn}>
        <Text style={styles.sectionCardTitle} numberOfLines={1}>
          {eventItem.title}
        </Text>
        <Text style={styles.sectionCardSubtitle} numberOfLines={1}>
          {eventItem.subtitle}
        </Text>
      </View>

      <SaveToggleButton
        testID={`artist-event-save-${eventItem.id}`}
        isSaved={eventItem.isSaved}
        itemTitle={eventItem.venue}
        onPress={onToggleSave}
      />
    </View>
  );
}

function ArtistMerchRow({
  merchItem,
  onPress,
}: {
  merchItem: ArtistMerchItem;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={`artist-merch-row-${merchItem.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
      style={({ pressed }) => [
        styles.sectionCardRow,
        pressed && styles.pressedOpacity,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[merchItem.imageKey]}
        style={styles.merchImage}
        contentFit="cover"
      />
      <View style={styles.sectionCardText}>
        <Text style={styles.sectionCardTitle} numberOfLines={2}>
          {merchItem.title}
        </Text>
        <Text style={styles.merchPrice}>{merchItem.priceDisplay}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  listContent: {
    paddingBottom: 112,
  },
  stateContainer: {
    flex: 1,
    backgroundColor: colors.artistBackground,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorTitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceElevated,
  },
  retryLabel: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  heroContainer: {
    width: '100%',
    height: 318,
    justifyContent: 'flex-end',
  },
  backButton: {
    position: 'absolute',
    left: 10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroArtistName: {
    ...typography.heroTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingBottom: 8,
  },
  metaContainer: {
    paddingHorizontal: spacing.lg,
  },
  monthlyListenersText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 10,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  clipThumbButton: {
    width: 32,
    height: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.textPrimary,
    overflow: 'hidden',
  },
  clipThumbImage: {
    width: '100%',
    height: '100%',
  },
  followButtonWrapper: {
    marginLeft: 20,
  },
  overflowIconButton: {
    marginLeft: 14,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsSpacer: {
    flex: 1,
  },
  shuffleButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    position: 'absolute',
    bottom: 2,
  },
  playButton: {
    marginLeft: 14,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    backgroundColor: colors.accentPressed,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginTop: 18,
  },
  tabItem: {
    paddingBottom: 6,
  },
  tabLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  tabLabelActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  tabUnderline: {
    height: 2.5,
    marginTop: 6,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  tabUnderlineActive: {
    backgroundColor: colors.accent,
  },
  popularHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginTop: 18,
    marginBottom: 12,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 7,
  },
  trackMainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackRank: {
    width: 24,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  trackCover: {
    width: 49,
    height: 49,
    borderRadius: radius.xs,
  },
  trackTextColumn: {
    flex: 1,
    marginLeft: spacing.md,
    gap: 3,
  },
  trackTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  trackTitleActive: {
    color: colors.accent,
  },
  trackSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackPlayCount: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  rowOverflowButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  sectionCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    gap: spacing.md,
  },
  clipCardImage: {
    width: 64,
    height: 80,
    borderRadius: radius.sm,
  },
  merchImage: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
  },
  sectionCardText: {
    flex: 1,
    gap: 4,
  },
  sectionCardTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  sectionCardSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  merchPrice: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    gap: spacing.md,
  },
  eventTextColumn: {
    flex: 1,
    gap: 3,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
