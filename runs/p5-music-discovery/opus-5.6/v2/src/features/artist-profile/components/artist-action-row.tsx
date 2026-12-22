import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FollowButton } from '@/components/catalog/follow-button';
import { IconButton } from '@/components/ui/icon-button';
import { ClipPreviewButton } from '@/features/artist-profile/components/clip-preview-button';
import { useToggleArtistFollow } from '@/hooks/use-toggle-artist-follow';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistActionRowProps {
  artist: ArtistProfileResponse;
  onTogglePlayback: () => void;
  onToggleShuffle: () => void;
}

export function ArtistActionRow({
  artist,
  onTogglePlayback,
  onToggleShuffle,
}: ArtistActionRowProps) {
  const toggleArtistFollow = useToggleArtistFollow();
  const { isPlaying, shuffleEnabled } = artist.playback;

  function showArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () =>
          toggleArtistFollow({
            slug: artist.slug,
            isFollowing: artist.isFollowing,
          }),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.actionRow}>
        <View style={styles.leftCluster}>
          <ClipPreviewButton
            imageKey={artist.clipPreviewImageKey}
            clip={artist.clips[0]}
          />
          <FollowButton
            artistSlug={artist.slug}
            artistName={artist.name}
            isFollowing={artist.isFollowing}
            style={styles.followButton}
          />
          <IconButton
            symbolName="ellipsis"
            size={22}
            tintColor={colors.textSecondary}
            accessibilityLabel={`More options for ${artist.name}`}
            onPress={showArtistMenu}
          />
        </View>

        <View style={styles.rightCluster}>
          <IconButton
            symbolName="shuffle"
            size={26}
            weight="semibold"
            tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
            accessibilityLabel="Shuffle"
            accessibilityState={{ selected: shuffleEnabled }}
            onPress={onToggleShuffle}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            onPress={onTogglePlayback}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
            ]}
          >
            <SymbolView
              name={isPlaying ? 'pause.fill' : 'play.fill'}
              size={22}
              tintColor={colors.onLight}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  monthlyListeners: {
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  followButton: {
    minWidth: 72,
    minHeight: 32,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
  },
  playButton: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24.5,
    backgroundColor: colors.accent,
  },
  playButtonPressed: {
    backgroundColor: colors.accentPressed,
  },
});
