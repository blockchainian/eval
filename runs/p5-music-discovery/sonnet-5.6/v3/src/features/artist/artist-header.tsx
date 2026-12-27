import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { FollowButton } from '@/components/follow-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

export interface ArtistHeaderProps {
  artist: ArtistProfileResponse;
  activeTabLabel: string;
  onSelectTab: (tabLabel: string) => void;
  updatePlayback: (input: PlaybackUpdateInput) => void;
}

export function ArtistHeader({
  artist,
  activeTabLabel,
  onSelectTab,
  updatePlayback,
}: ArtistHeaderProps) {
  const followArtist = useFollowArtist();
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;

  function togglePlay() {
    if (activeTrackId) {
      updatePlayback({ isPlaying: !isPlaying });
    } else {
      updatePlayback({ trackId: artist.popularTracks[0]?.id, isPlaying: true });
    }
  }

  function openArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () =>
          followArtist.mutate({
            slug: artist.slug,
            following: !artist.isFollowing,
          }),
      },
    ]);
  }

  function openClipPreview() {
    const previewClip = artist.clips[0];
    Alert.alert(
      previewClip?.title ?? artist.name,
      previewClip?.durationLabel,
    );
  }

  return (
    <View>
      {/* Hero artwork with the artist name */}
      <View style={styles.hero}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
        <Text accessibilityRole="header" style={styles.artistName}>
          {artist.name}
        </Text>
      </View>

      <Text style={styles.listenersLabel}>{artist.monthlyListenersLabel}</Text>

      {/* Actions */}
      <View style={styles.actionRow}>
        <FeedbackPressable
          accessibilityLabel="Clip preview"
          hitSlop={6}
          onPress={openClipPreview}
          style={styles.clipThumbFrame}
        >
          <Image
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            style={styles.clipThumb}
            contentFit="cover"
          />
        </FeedbackPressable>

        <View style={styles.followSlot}>
          <FollowButton
            artistSlug={artist.slug}
            artistName={artist.name}
            isFollowing={artist.isFollowing}
          />
        </View>

        <FeedbackPressable
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={openArtistMenu}
          style={styles.iconButton}
        >
          <SymbolView name="ellipsis" tintColor={colors.textSecondary} size={22} />
        </FeedbackPressable>

        <View style={styles.spacer} />

        <FeedbackPressable
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          onPress={() => updatePlayback({ shuffleEnabled: !shuffleEnabled })}
          style={styles.iconButton}
        >
          <SymbolView
            name="shuffle"
            tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
            size={26}
          />
        </FeedbackPressable>

        <FeedbackPressable
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={togglePlay}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            tintColor={colors.background}
            size={20}
          />
        </FeedbackPressable>
      </View>

      {/* Content tabs */}
      <View accessibilityRole="tablist" style={styles.tabRow}>
        {artist.tabs.map((tabLabel) => {
          const isActive = tabLabel === activeTabLabel;

          return (
            <FeedbackPressable
              key={tabLabel}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelectTab(tabLabel)}
              style={styles.tab}
            >
              <View style={[styles.tabUnderline, isActive && styles.activeTabUnderline]}>
                <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
                  {tabLabel}
                </Text>
              </View>
            </FeedbackPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
  },
  artistName: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 6,
    color: colors.textPrimary,
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  listenersLabel: {
    marginTop: 9,
    paddingHorizontal: spacing.lg,
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  clipThumbFrame: {
    width: 32,
    height: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.textSecondary,
    overflow: 'hidden',
  },
  clipThumb: {
    flex: 1,
  },
  followSlot: {
    marginLeft: spacing.xxl,
    marginRight: spacing.md,
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    flex: 1,
  },
  playButton: {
    width: 48,
    height: 48,
    marginLeft: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 25,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minWidth: 35,
    minHeight: 44,
    justifyContent: 'center',
  },
  tabUnderline: {
    paddingBottom: 9,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabUnderline: {
    borderBottomColor: colors.accent,
  },
  tabLabel: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  activeTabLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
