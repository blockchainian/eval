import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowArtistButton } from '@/components/music/follow-artist-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { LineIcon } from '@/components/ui/line-icon';
import {
  QueryErrorMessage,
  QueryLoadingIndicator,
} from '@/components/ui/query-status';
import { useTabBarHeight } from '@/components/ui/tab-bar-metrics';
import {
  ArtistTabRow,
  buildArtistTabContent,
} from '@/features/artist-profile/artist-tab-content';
import {
  useArtistProfile,
  useFollowArtist,
  useUpdatePlayback,
} from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionSheet } from '@/lib/native/action-sheet';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistProfileResponse,
  AssetKey,
  PlaybackUpdateInput,
} from '@/types/music';

export function ArtistProfileScreen({ artistSlug }: { artistSlug: string }) {
  const artistQuery = useArtistProfile(artistSlug);

  return (
    <View style={styles.screen}>
      <BackButton />

      {artistQuery.data ? (
        <ArtistProfileContent artist={artistQuery.data} />
      ) : (
        <View style={styles.queryStatus}>
          {artistQuery.isError ? (
            <QueryErrorMessage
              title="Couldn’t load this artist"
              onRetry={() => void artistQuery.refetch()}
            />
          ) : (
            <QueryLoadingIndicator label="Loading artist" />
          )}
        </View>
      )}
    </View>
  );
}

function BackButton() {
  const router = useRouter();
  const { top: topInset } = useSafeAreaInsets();

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  return (
    <HapticPressable
      accessibilityLabel="Back"
      onPress={goBack}
      style={[
        styles.iconButton,
        styles.backButton,
        { top: Math.max(topInset - 13, 0) },
      ]}
    >
      <SymbolView name="chevron.left" size={16} tintColor={colors.textPrimary} />
    </HapticPressable>
  );
}

function ArtistProfileContent({ artist }: { artist: ArtistProfileResponse }) {
  const [selectedTab, setSelectedTab] = useState(artist.tabs[0]);
  const tabBarHeight = useTabBarHeight();
  const tabContent = buildArtistTabContent(artist, selectedTab);

  return (
    <FlatList
      data={tabContent.rows}
      keyExtractor={(row) => row.id}
      renderItem={({ item: row }) => (
        <ArtistTabRow row={row} playback={artist.playback} />
      )}
      ListHeaderComponent={
        <>
          <ArtistHero name={artist.name} heroImageKey={artist.heroImageKey} />

          <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

          <ArtistControls artist={artist} />

          <ArtistTabList
            tabs={artist.tabs}
            selectedTab={selectedTab}
            onSelectTab={setSelectedTab}
          />

          <Text accessibilityRole="header" style={styles.sectionHeading}>
            {tabContent.heading}
          </Text>
        </>
      }
      ListEmptyComponent={
        <Text style={styles.emptyMessage}>Nothing here yet</Text>
      }
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: tabBarHeight + spacing.lg }}
      scrollIndicatorInsets={{ bottom: tabBarHeight }}
    />
  );
}

interface ArtistHeroProps {
  name: string;
  heroImageKey: AssetKey;
}

/** The hero artwork already includes the dark fade behind the name. */
function ArtistHero({ name, heroImageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />

      <Text accessibilityRole="header" numberOfLines={2} style={styles.name}>
        {name}
      </Text>
    </View>
  );
}

function ArtistControls({ artist }: { artist: ArtistProfileResponse }) {
  const followArtist = useFollowArtist();
  const updatePlayback = useUpdatePlayback();
  const { isFollowing, name, playback, slug } = artist;
  const previewClip = artist.clips.at(0);
  const playableTrackId = playback.activeTrackId ?? artist.popularTracks.at(0)?.id;

  function sendPlaybackUpdate(update: PlaybackUpdateInput) {
    updatePlayback.mutate({ update, previousPlayback: playback });
  }

  function openArtistMenu() {
    showActionSheet({
      title: name,
      actions: [
        {
          label: isFollowing ? 'Unfollow' : 'Follow',
          onSelect: () =>
            followArtist.mutate({ slug, isFollowing: !isFollowing }),
        },
        {
          label: 'Shuffle Play',
          onSelect: () =>
            sendPlaybackUpdate({
              trackId: playableTrackId,
              isPlaying: playableTrackId !== undefined,
              shuffleEnabled: true,
            }),
        },
      ],
    });
  }

  return (
    <View style={styles.controls}>
      {previewClip && (
        <ClipPreviewButton
          clip={previewClip}
          imageKey={artist.clipPreviewImageKey}
        />
      )}

      <FollowArtistButton
        artistSlug={slug}
        artistName={name}
        isFollowing={isFollowing}
      />

      <HapticPressable
        accessibilityLabel={`More options for ${name}`}
        onPress={openArtistMenu}
        style={[styles.iconButton, styles.menuButton]}
      >
        <SymbolView name="ellipsis" size={21} tintColor={colors.textPrimary} />
      </HapticPressable>

      <HapticPressable
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: playback.shuffleEnabled }}
        onPress={() =>
          sendPlaybackUpdate({ shuffleEnabled: !playback.shuffleEnabled })
        }
        style={[styles.iconButton, styles.shuffleButton]}
      >
        <LineIcon
          name="shuffle"
          color={
            playback.shuffleEnabled ? colors.accent : colors.textSecondary
          }
        />
      </HapticPressable>

      <HapticPressable
        accessibilityLabel={playback.isPlaying ? `Pause ${name}` : `Play ${name}`}
        accessibilityState={{ disabled: playableTrackId === undefined }}
        disabled={playableTrackId === undefined}
        onPress={() =>
          sendPlaybackUpdate({
            trackId: playableTrackId,
            isPlaying: !playback.isPlaying,
          })
        }
        style={styles.playButton}
      >
        <SymbolView
          name={playback.isPlaying ? 'pause.fill' : 'play.fill'}
          size={18}
          tintColor="black"
          style={!playback.isPlaying && styles.playIcon}
        />
      </HapticPressable>
    </View>
  );
}

interface ClipPreviewButtonProps {
  clip: ArtistClip;
  imageKey: AssetKey;
}

function ClipPreviewButton({ clip, imageKey }: ClipPreviewButtonProps) {
  return (
    <HapticPressable
      accessibilityLabel={`Preview clip, ${clip.title}`}
      hitSlop={6}
      onPress={() =>
        showActionSheet({
          title: clip.title,
          message: clip.durationLabel,
          actions: [],
        })
      }
      style={styles.clipPreviewButton}
    >
      <Image source={IMAGE_ASSETS[imageKey]} style={styles.clipPreview} />
    </HapticPressable>
  );
}

interface ArtistTabListProps {
  tabs: string[];
  selectedTab: string;
  onSelectTab: (tab: string) => void;
}

function ArtistTabList({ tabs, selectedTab, onSelectTab }: ArtistTabListProps) {
  return (
    <View accessibilityRole="tablist" style={styles.tabList}>
      {tabs.map((tab) => {
        const isSelected = tab === selectedTab;

        return (
          <HapticPressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ top: 2, bottom: 6, left: 12, right: 12 }}
            onPress={() => onSelectTab(tab)}
            style={[styles.tab, isSelected && styles.selectedTab]}
          >
            <Text style={[styles.tabLabel, isSelected && styles.selectedTabLabel]}>
              {tab}
            </Text>
          </HapticPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  queryStatus: {
    flex: 1,
    justifyContent: 'center',
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 9,
    zIndex: 1,
  },

  // Hero
  hero: {
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
  listeners: {
    ...typography.body,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingTop: 9,
  },

  // Controls
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: 9,
  },
  clipPreviewButton: {
    marginRight: spacing.xxl,
  },
  clipPreview: {
    width: 32,
    height: 40,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  menuButton: {
    marginLeft: 14,
  },
  shuffleButton: {
    marginLeft: 'auto',
    marginRight: 10,
  },
  playButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  playIcon: {
    marginLeft: 3,
  },

  // Tabs
  tabList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minHeight: 40,
    justifyContent: 'flex-end',
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  selectedTab: {
    borderBottomColor: colors.accent,
  },
  tabLabel: {
    fontSize: 16,
    letterSpacing: -0.1,
    color: colors.textSecondary,
  },
  selectedTabLabel: {
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.textPrimary,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: 9,
  },
  emptyMessage: {
    ...typography.body,
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
