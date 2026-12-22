import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/catalog/follow-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { useSetArtistFollowing } from '@/hooks/use-set-artist-following';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/show-action-menu';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistActionsProps {
  artist: ArtistProfileResponse;
  onPressClipPreview: () => void;
  onToggleShuffle: () => void;
  onTogglePlaying: () => void;
}

export function ArtistActions({
  artist,
  onPressClipPreview,
  onToggleShuffle,
  onTogglePlaying,
}: ArtistActionsProps) {
  const setArtistFollowing = useSetArtistFollowing(artist.slug);
  const { isPlaying, shuffleEnabled } = artist.playback;

  function openArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () => setArtistFollowing(!artist.isFollowing),
      },
    ]);
  }

  return (
    <View style={styles.section}>
      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.controls}>
        <FeedbackPressable
          testID="clip-preview-button"
          accessibilityLabel={`Preview ${artist.name} clip`}
          hitSlop={6}
          onPress={onPressClipPreview}
        >
          <Image
            accessible={false}
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            contentFit="cover"
            style={styles.clipThumbnail}
          />
        </FeedbackPressable>

        <View style={styles.followButton}>
          <FollowButton
            artistSlug={artist.slug}
            artistName={artist.name}
            isFollowing={artist.isFollowing}
          />
        </View>

        <IconButton
          testID="artist-overflow-button"
          accessibilityLabel={`More options for ${artist.name}`}
          symbolName="ellipsis"
          symbolSize={20}
          tintColor={colors.textPrimary}
          onPress={openArtistMenu}
          style={styles.overflowButton}
        />

        <View style={styles.spacer} />

        <IconButton
          testID="shuffle-button"
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          symbolName="shuffle"
          symbolSize={28}
          tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
          onPress={onToggleShuffle}
        />

        <FeedbackPressable
          testID="play-button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          accessibilityState={{ selected: isPlaying }}
          onPress={onTogglePlaying}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={20}
            tintColor={colors.onLight}
          />
        </FeedbackPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  listeners: {
    ...typography.caption,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clipThumbnail: {
    width: 32,
    height: 40,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  followButton: {
    marginLeft: spacing.xxl,
  },
  overflowButton: {
    marginLeft: 14,
  },
  spacer: {
    flex: 1,
  },
  playButton: {
    width: 48,
    height: 48,
    marginLeft: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
});
