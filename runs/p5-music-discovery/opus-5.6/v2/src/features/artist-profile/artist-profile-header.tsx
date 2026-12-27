import { Alert, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import {
  useArtistFollowMutation,
  usePlaybackMutation,
} from '@/hooks/use-music-mutations';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistProfileHeaderProps {
  artist: ArtistProfileResponse;
}

export function ArtistProfileHeader({ artist }: ArtistProfileHeaderProps) {
  return (
    <View>
      <View style={styles.hero}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
        />
        <Text
          accessibilityRole="header"
          adjustsFontSizeToFit
          numberOfLines={1}
          style={styles.name}
        >
          {artist.name}
        </Text>
      </View>

      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.controls}>
        <ArtistActions artist={artist} />
        <ArtistPlaybackControls artist={artist} />
      </View>
    </View>
  );
}

function ArtistActions({ artist }: ArtistProfileHeaderProps) {
  const followMutation = useArtistFollowMutation();

  const showClipPreview = () => {
    const previewClip = artist.clips[0];

    Alert.alert(
      previewClip?.title ?? artist.name,
      previewClip && `Clip • ${previewClip.durationLabel}`,
    );
  };

  const showArtistMenu = () => {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () =>
          followMutation.mutate({
            slug: artist.slug,
            isFollowing: !artist.isFollowing,
          }),
      },
    ]);
  };

  return (
    <View style={styles.artistActions}>
      <HapticPressable
        accessibilityLabel="Preview clip"
        hitSlop={6}
        onPress={showClipPreview}
      >
        <Image
          source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
          contentFit="cover"
          style={styles.clipThumbnail}
        />
      </HapticPressable>

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />

      <IconButton
        accessibilityLabel={`More options for ${artist.name}`}
        symbolName="ellipsis"
        size={20}
        color={colors.textPrimary}
        onPress={showArtistMenu}
      />
    </View>
  );
}

function ArtistPlaybackControls({ artist }: ArtistProfileHeaderProps) {
  const playbackMutation = usePlaybackMutation(artist.slug);
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;

  const togglePlayback = () => {
    playbackMutation.mutate(
      isPlaying
        ? { isPlaying: false }
        : {
            trackId: activeTrackId ?? artist.popularTracks[0]?.id,
            isPlaying: true,
          },
    );
  };

  return (
    <View style={styles.playbackControls}>
      <IconButton
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: shuffleEnabled }}
        symbolName="shuffle"
        size={24}
        color={shuffleEnabled ? colors.accent : colors.textSecondary}
        onPress={() =>
          playbackMutation.mutate({ shuffleEnabled: !shuffleEnabled })
        }
      />

      <HapticPressable
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        onPress={togglePlayback}
        style={styles.playButton}
      >
        <SymbolView
          name={isPlaying ? 'pause.fill' : 'play.fill'}
          size={20}
          tintColor="#000000"
        />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    // Native proportions of the pre-cropped hero artwork.
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
  monthlyListeners: {
    ...typography.caption,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  artistActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
  },
  clipThumbnail: {
    width: 32,
    height: 40,
    borderWidth: 2,
    borderColor: colors.thumbnailBorder,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  playbackControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
  },
  playButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
});
