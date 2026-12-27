import { Alert, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/follow-button';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { usePlaybackUpdate } from '@/features/artist-profile/use-playback-update';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/show-action-menu';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistHeaderProps {
  artist: ArtistProfileResponse;
}

/** Hero artwork, listener count, and the artist's action row. */
export function ArtistHeader({ artist }: ArtistHeaderProps) {
  const artistFollow = useArtistFollow();
  const playbackUpdate = usePlaybackUpdate();
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;
  const previewClip = artist.clips[0];

  return (
    <View>
      <View style={styles.hero}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.35)']}
          style={styles.heroShade}
        />
        <Text accessibilityRole="header" style={styles.name}>
          {artist.name}
        </Text>
      </View>

      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.actionRow}>
        <PressableFeedback
          accessibilityLabel="Clip preview"
          hitSlop={8}
          onPress={() => {
            Alert.alert(
              previewClip?.title ?? artist.name,
              previewClip?.durationLabel,
            );
          }}
          style={styles.clipThumbnail}
        >
          <Image
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            style={styles.clipImage}
            contentFit="cover"
          />
        </PressableFeedback>

        <FollowButton
          artistSlug={artist.slug}
          artistName={artist.name}
          isFollowing={artist.isFollowing}
        />

        <PressableFeedback
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={() => {
            showActionMenu(artist.name, [
              {
                label: artist.isFollowing ? 'Unfollow' : 'Follow',
                onSelect: () => {
                  artistFollow.mutate({
                    artistSlug: artist.slug,
                    isFollowing: !artist.isFollowing,
                  });
                },
              },
            ]);
          }}
          style={styles.iconButton}
        >
          <SymbolView name="ellipsis" tintColor={colors.textSecondary} size={22} />
        </PressableFeedback>

        <View style={styles.spacer} />

        <PressableFeedback
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          disabled={playbackUpdate.isPending}
          onPress={() => {
            playbackUpdate.mutate({ shuffleEnabled: !shuffleEnabled });
          }}
          style={styles.iconButton}
        >
          <SymbolView
            name="shuffle"
            tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
            size={26}
            weight="semibold"
          />
        </PressableFeedback>

        <PressableFeedback
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          disabled={playbackUpdate.isPending}
          onPress={() => {
            playbackUpdate.mutate({
              trackId: activeTrackId ?? artist.popularTracks[0]?.id ?? null,
              isPlaying: !isPlaying,
            });
          }}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            tintColor={colors.artistBackground}
            size={20}
          />
        </PressableFeedback>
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
  heroShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  name: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 7,
    color: colors.textPrimary,
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -1,
  },
  listeners: {
    marginTop: 9,
    paddingHorizontal: spacing.lg,
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
  },
  clipThumbnail: {
    width: 32,
    height: 40,
    marginRight: spacing.xxl,
    borderWidth: 2,
    borderColor: colors.thumbnailBorder,
    borderRadius: 7,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  clipImage: {
    flex: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    marginLeft: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    flex: 1,
  },
  playButton: {
    width: 48,
    height: 48,
    marginLeft: 11,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
