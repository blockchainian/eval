import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowButton } from '@/components/ui/follow-button';
import { OverflowButton } from '@/components/ui/overflow-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import {
  useArtistProfileQuery,
  useToggleFollowMutation,
  useToggleSaveMutation,
  useUpdatePlaybackMutation,
} from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { presentNativeActionSheet } from '@/lib/ui/action-sheet';
import { colors, radius } from '@/theme';
import type { ArtistClip, ArtistPopularTrack } from '@/types/music';

interface ArtistProfileScreenProps {
  slug: string;
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useArtistProfileQuery(slug);
  const followMutation = useToggleFollowMutation(slug);
  const saveMutation = useToggleSaveMutation();
  const playbackMutation = useUpdatePlaybackMutation(slug);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  };

  const openClipPreview = (clip?: ArtistClip) => {
    Alert.alert(
      clip?.title ?? 'Artist Clip',
      `Duration: ${clip?.durationLabel ?? '0:30'}`,
      [{ text: 'Close' }],
    );
  };

  const openArtistMenu = () => {
    if (!data) {
      return;
    }

    presentNativeActionSheet(data.name, [
      {
        label: data.isFollowing ? 'Unfollow' : 'Follow',
        onPress: () => {
          followMutation.mutate(undefined);
        },
      },
      {
        label: 'Share Artist',
        onPress: () => {
          Alert.alert('Share Artist', `Shared ${data.name}`, [{ text: 'OK' }]);
        },
      },
    ]);
  };

  const openTrackMenu = (track: ArtistPopularTrack) => {
    presentNativeActionSheet(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          saveMutation.mutate({ itemId: track.id });
        },
      },
    ]);
  };

  const handleTogglePlay = () => {
    if (!data) {
      return;
    }

    if (data.playback.isPlaying) {
      playbackMutation.mutate({ isPlaying: false });
    } else {
      playbackMutation.mutate({
        trackId:
          data.playback.activeTrackId ?? data.popularTracks[0]?.id ?? null,
        isPlaying: true,
      });
    }
  };

  const handleTrackPress = (track: ArtistPopularTrack) => {
    if (!data) {
      return;
    }

    if (data.playback.activeTrackId === track.id) {
      playbackMutation.mutate({ isPlaying: !data.playback.isPlaying });
    } else {
      playbackMutation.mutate({ trackId: track.id, isPlaying: true });
    }
  };

  const backButtonTop = Math.max(insets.top - 13, 8);

  if (isLoading) {
    return (
      <View style={styles.root}>
        <PressableScale
          onPress={handleGoBack}
          haptic="light"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.backButton, { top: backButtonTop }]}
        >
          <SymbolView
            name="chevron.left"
            size={20}
            weight="medium"
            tintColor={colors.white}
            fallback={<Text style={styles.backFallback}>{'<'}</Text>}
          />
        </PressableScale>
        <View style={styles.centeredState}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.root}>
        <PressableScale
          onPress={handleGoBack}
          haptic="light"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.backButton, { top: backButtonTop }]}
        >
          <SymbolView
            name="chevron.left"
            size={20}
            weight="medium"
            tintColor={colors.white}
            fallback={<Text style={styles.backFallback}>{'<'}</Text>}
          />
        </PressableScale>
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>Unable to load artist profile.</Text>
          <PressableScale
            onPress={() => {
              void refetch();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading artist profile"
            style={styles.retryButton}
          >
            <Text style={styles.retryLabel}>Retry</Text>
          </PressableScale>
        </View>
      </View>
    );
  }

  const activeTab =
    selectedTab && data.tabs.includes(selectedTab)
      ? selectedTab
      : (data.tabs[0] ?? 'Music');

  return (
    <View style={styles.root}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <View style={styles.heroContainer}>
          <Image
            source={IMAGE_ASSETS[data.heroImageKey]}
            style={styles.heroImage}
            contentFit="cover"
          />
          <PressableScale
            onPress={handleGoBack}
            haptic="light"
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.backButton, { top: backButtonTop }]}
          >
            <SymbolView
              name="chevron.left"
              size={19}
              weight="regular"
              tintColor={colors.white}
              fallback={<Text style={styles.backFallback}>{'<'}</Text>}
            />
          </PressableScale>
          <Text
            style={styles.artistName}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            {data.name}
          </Text>
        </View>

        <Text style={styles.monthlyListeners}>
          {data.monthlyListenersLabel}
        </Text>

        <View style={styles.actionRow}>
          <View style={styles.actionLeft}>
            <PressableScale
              onPress={() => openClipPreview(data.clips[0])}
              haptic="light"
              hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Preview artist clip"
              style={styles.clipPreviewButton}
            >
              <Image
                source={IMAGE_ASSETS[data.clipPreviewImageKey]}
                style={styles.clipPreviewImage}
                contentFit="cover"
              />
            </PressableScale>

            <View style={styles.followWrapper}>
              <FollowButton
                height={32}
                borderColor={colors.borderFollowArtist}
                isFollowing={data.isFollowing}
                artistName={data.name}
                onPress={() => {
                  followMutation.mutate(undefined);
                }}
              />
            </View>

            <View style={styles.headerOverflowWrapper}>
              <OverflowButton
                color={colors.textArtistSecondary}
                size={20}
                accessibilityLabel={`More options for ${data.name}`}
                onPress={openArtistMenu}
              />
            </View>
          </View>

          <View style={styles.actionRight}>
            <PressableScale
              onPress={() => {
                playbackMutation.mutate({
                  shuffleEnabled: !data.playback.shuffleEnabled,
                });
              }}
              haptic="selection"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Toggle shuffle"
              accessibilityState={{ selected: data.playback.shuffleEnabled }}
            >
              <SymbolView
                name="shuffle"
                size={28}
                tintColor={
                  data.playback.shuffleEnabled
                    ? colors.accent
                    : colors.textArtistSecondary
                }
                fallback={
                  <Text
                    style={[
                      styles.shuffleFallback,
                      {
                        color: data.playback.shuffleEnabled
                          ? colors.accent
                          : colors.textArtistSecondary,
                      },
                    ]}
                  >
                    ⇄
                  </Text>
                }
              />
            </PressableScale>

            <PressableScale
              onPress={handleTogglePlay}
              haptic="light"
              accessibilityRole="button"
              accessibilityLabel={data.playback.isPlaying ? 'Pause' : 'Play'}
              accessibilityState={{ selected: data.playback.isPlaying }}
              style={styles.playButton}
            >
              <SymbolView
                name={data.playback.isPlaying ? 'pause.fill' : 'play.fill'}
                size={20}
                tintColor={colors.black}
                style={{ marginLeft: data.playback.isPlaying ? 0 : 2 }}
                fallback={
                  <Text
                    style={[
                      styles.playFallback,
                      { marginLeft: data.playback.isPlaying ? 0 : 2 },
                    ]}
                  >
                    {data.playback.isPlaying ? '❚❚' : '▶'}
                  </Text>
                }
              />
            </PressableScale>
          </View>
        </View>

        <View style={styles.tabRow} accessibilityRole="tablist">
          {data.tabs.map((tab) => {
            const isActive = tab === activeTab;

            return (
              <PressableScale
                key={tab}
                onPress={() => setSelectedTab(tab)}
                haptic="selection"
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={styles.tabButton}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    isActive ? styles.tabLabelActive : styles.tabLabelInactive,
                  ]}
                >
                  {tab}
                </Text>
                {isActive ? <View style={styles.tabUnderline} /> : null}
              </PressableScale>
            );
          })}
        </View>

        {activeTab === 'Music' ? (
          <View>
            <Text style={styles.sectionHeading}>Popular</Text>
            {data.popularTracks.map((track) => {
              const isActiveTrack = data.playback.activeTrackId === track.id;

              return (
                <View key={track.id} style={styles.trackRow}>
                  <PressableScale
                    onPress={() => handleTrackPress(track)}
                    haptic="selection"
                    accessibilityRole="button"
                    accessibilityLabel={`${track.title}, ${track.playCountDisplay} plays`}
                    accessibilityState={{ selected: isActiveTrack }}
                    style={styles.trackPressable}
                  >
                    <Text
                      style={[
                        styles.trackRank,
                        isActiveTrack ? styles.activeAccentText : null,
                      ]}
                    >
                      {track.rank}
                    </Text>

                    <Image
                      source={IMAGE_ASSETS[track.imageKey]}
                      style={styles.trackCover}
                      contentFit="cover"
                    />

                    <View style={styles.trackMeta}>
                      <Text
                        style={[
                          styles.trackTitle,
                          isActiveTrack ? styles.activeAccentText : null,
                        ]}
                        numberOfLines={1}
                      >
                        {track.title}
                      </Text>

                      <View style={styles.playCountRow}>
                        {track.hasVideo ? (
                          <SymbolView
                            name="play.rectangle"
                            size={14}
                            tintColor={colors.textArtistSecondary}
                            fallback={
                              <Text style={styles.videoFallback}>▶</Text>
                            }
                          />
                        ) : null}
                        <Text style={styles.playCountText} numberOfLines={1}>
                          {track.hasVideo
                            ? `Video • ${track.playCountDisplay}`
                            : track.playCountDisplay}
                        </Text>
                      </View>
                    </View>
                  </PressableScale>

                  <OverflowButton
                    color={colors.textArtistSecondary}
                    accessibilityLabel={`More options for ${track.title}`}
                    onPress={() => openTrackMenu(track)}
                  />
                </View>
              );
            })}
          </View>
        ) : null}

        {activeTab === 'Clips' ? (
          <View>
            <Text style={styles.sectionHeading}>Clips</Text>
            <View style={styles.clipsList}>
              {data.clips.map((clip) => (
                <PressableScale
                  key={clip.id}
                  onPress={() => openClipPreview(clip)}
                  haptic="light"
                  accessibilityRole="button"
                  accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
                  style={styles.clipCard}
                >
                  <Image
                    source={IMAGE_ASSETS[clip.imageKey]}
                    style={styles.clipCardImage}
                    contentFit="cover"
                  />
                  <View style={styles.clipCardMeta}>
                    <Text style={styles.clipCardTitle} numberOfLines={2}>
                      {clip.title}
                    </Text>
                    <View style={styles.durationBadge}>
                      <Text style={styles.durationBadgeText}>
                        {clip.durationLabel}
                      </Text>
                    </View>
                  </View>
                </PressableScale>
              ))}
            </View>
          </View>
        ) : null}

        {activeTab === 'Events' ? (
          <View>
            <Text style={styles.sectionHeading}>Upcoming Events</Text>
            {data.events.map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <View style={styles.eventDateBox}>
                  <Text style={styles.eventMonth}>{event.monthShort}</Text>
                  <Text style={styles.eventDay}>{event.dayOfMonth}</Text>
                </View>
                <View style={styles.eventMeta}>
                  <Text style={styles.eventTitle} numberOfLines={1}>
                    {event.title}
                  </Text>
                  <Text style={styles.eventVenue} numberOfLines={1}>
                    {event.venue}
                  </Text>
                </View>
                <SaveToggleButton
                  isSaved={event.isSaved}
                  itemTitle={event.title}
                  onPress={() => {
                    saveMutation.mutate({ itemId: event.id });
                  }}
                />
              </View>
            ))}
          </View>
        ) : null}

        {activeTab === 'Merch' ? (
          <View>
            <Text style={styles.sectionHeading}>Merch</Text>
            {data.merch.map((item) => (
              <View key={item.id} style={styles.merchRow}>
                <Image
                  source={IMAGE_ASSETS[item.imageKey]}
                  style={styles.merchCover}
                  contentFit="cover"
                />
                <View style={styles.merchMeta}>
                  <Text style={styles.merchTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.merchPrice}>{item.priceDisplay}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 16,
  },
  errorTitle: {
    color: colors.textArtistSecondary,
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    color: colors.black,
    fontSize: 14,
    fontWeight: '700',
  },
  heroContainer: {
    width: '100%',
    height: 318,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: 318,
  },
  backButton: {
    position: 'absolute',
    left: 10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  backFallback: {
    color: colors.white,
    fontSize: 22,
    fontWeight: '500',
  },
  artistName: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 10,
    color: colors.white,
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1.2,
  },
  monthlyListeners: {
    marginTop: 9,
    paddingHorizontal: 16,
    color: colors.textArtistSecondary,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    marginTop: 9,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clipPreviewButton: {
    width: 32,
    height: 40,
    borderRadius: 7,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.borderClipFrame,
    padding: 2,
    backgroundColor: colors.artistBackground,
  },
  clipPreviewImage: {
    width: '100%',
    height: '100%',
    borderRadius: 3,
  },
  followWrapper: {
    marginLeft: 24,
  },
  headerOverflowWrapper: {
    marginLeft: 22,
  },
  actionRight: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 19,
  },
  shuffleFallback: {
    fontSize: 20,
    fontWeight: '600',
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playFallback: {
    color: colors.black,
    fontSize: 18,
    fontWeight: '700',
  },
  tabRow: {
    marginTop: 6,
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 22,
  },
  tabButton: {
    paddingTop: 6,
    paddingBottom: 9,
    minHeight: 34,
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: colors.textPrimary,
  },
  tabLabelInactive: {
    color: '#B6B6B6',
  },
  tabUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: colors.accentUnderline,
  },
  sectionHeading: {
    marginTop: 21,
    marginBottom: 10,
    paddingHorizontal: 16,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  trackRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  trackRank: {
    width: 26,
    textAlign: 'left',
    color: colors.textPrimary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  trackCover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  trackMeta: {
    marginLeft: 13,
    flex: 1,
    paddingRight: 8,
  },
  trackTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  activeAccentText: {
    color: colors.accent,
  },
  playCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  videoFallback: {
    color: colors.textArtistSecondary,
    fontSize: 11,
  },
  playCountText: {
    color: colors.textArtistSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  clipsList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  clipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: 10,
    gap: 12,
  },
  clipCardImage: {
    width: 54,
    height: 72,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  clipCardMeta: {
    flex: 1,
    gap: 6,
  },
  clipCardTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  durationBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.chipBackground,
  },
  durationBadgeText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  eventRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventDateBox: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.eventDateBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMonth: {
    color: colors.textArtistSecondary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  eventDay: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  eventMeta: {
    marginLeft: 13,
    flex: 1,
    paddingRight: 8,
  },
  eventTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  eventVenue: {
    marginTop: 3,
    color: colors.textArtistSecondary,
    fontSize: 13,
  },
  merchRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  merchCover: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  merchMeta: {
    marginLeft: 13,
    flex: 1,
    gap: 4,
  },
  merchTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  merchPrice: {
    color: colors.textArtistSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
