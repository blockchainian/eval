import { Alert, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { OverflowMenuButton } from '@/components/music/overflow-menu-button';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistActionRowProps {
  artist: ArtistProfileResponse;
  onTogglePlayback: () => void;
  onToggleShuffle: () => void;
}

export function ArtistActionRow({
  artist,
  onTogglePlayback,
  onToggleShuffle,
}: ArtistActionRowProps) {
  const { setArtistFollowing } = useArtistFollow();
  const { isPlaying, shuffleEnabled } = artist.playback;
  const previewClip = artist.clips[0];

  return (
    <View style={styles.row}>
      <View style={styles.artistActions}>
        {previewClip ? (
          <PressableFeedback
            accessibilityLabel={`Preview ${artist.name} clip`}
            haptic="selection"
            hitSlop={6}
            onPress={() => {
              Alert.alert(
                previewClip.title,
                `${artist.name} • ${previewClip.durationLabel}`,
              );
            }}
            style={styles.clipFrame}
          >
            <Image
              source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
              contentFit="cover"
              style={styles.clipImage}
            />
          </PressableFeedback>
        ) : null}

        <FollowButton
          artistName={artist.name}
          artistSlug={artist.slug}
          isFollowing={artist.isFollowing}
          style={styles.followButton}
        />

        <OverflowMenuButton
          subjectName={artist.name}
          menuActions={[
            {
              label: artist.isFollowing ? 'Unfollow' : 'Follow',
              onSelect: () => {
                setArtistFollowing({
                  slug: artist.slug,
                  following: !artist.isFollowing,
                });
              },
            },
          ]}
        />
      </View>

      <View style={styles.playbackControls}>
        <PressableFeedback
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          haptic="selection"
          onPress={onToggleShuffle}
          style={styles.shuffleButton}
        >
          <SymbolView
            name="shuffle"
            size={24}
            tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
          />
        </PressableFeedback>

        <PressableFeedback
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          haptic="impact"
          onPress={onTogglePlayback}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={22}
            tintColor="#000000"
          />
        </PressableFeedback>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  artistActions: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  clipFrame: {
    width: 32,
    height: 40,
    padding: 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  clipImage: {
    width: 24,
    height: 32,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  followButton: {
    flexShrink: 1,
    minWidth: 72,
    minHeight: 32,
    borderRadius: 16,
  },
  playbackControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  shuffleButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24.5,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
  },
});
