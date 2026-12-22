import { StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { ClipPreviewButton } from '@/features/artist-profile/clip-preview-button';
import { showActionMenu } from '@/lib/show-action-menu';
import { colors, layout, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistActionRowProps {
  artist: ArtistProfileResponse;
  onToggleFollow: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActionRow({
  artist,
  onToggleFollow,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionRowProps) {
  const { isPlaying, shuffleEnabled } = artist.playback;

  function showArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: onToggleFollow,
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <View style={styles.leftCluster}>
        <ClipPreviewButton artist={artist} />
        <FollowButton
          artistName={artist.name}
          isFollowing={artist.isFollowing}
          minHeight={32}
          onToggleFollow={onToggleFollow}
        />
        <IconButton
          accessibilityLabel={`More options for ${artist.name}`}
          hapticFeedback="selection"
          onPress={showArtistMenu}
          symbolName="ellipsis"
          symbolSize={20}
          tintColor={colors.textSecondary}
        />
      </View>

      <View style={styles.rightCluster}>
        <IconButton
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          hapticFeedback="impact"
          onPress={onToggleShuffle}
          symbolName="shuffle"
          tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
        />
        <FeedbackPressable
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          accessibilityState={{ selected: isPlaying }}
          hapticFeedback="impact"
          onPress={onTogglePlay}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={22}
            tintColor={colors.textOnLight}
          />
        </FeedbackPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenGutter,
    paddingVertical: spacing.sm,
  },
  leftCluster: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  playButton: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24.5,
    backgroundColor: colors.accent,
  },
});
