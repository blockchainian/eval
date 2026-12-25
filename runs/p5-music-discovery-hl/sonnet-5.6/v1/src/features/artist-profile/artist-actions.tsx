import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useArtistPlayback } from '@/features/artist-profile/use-artist-playback';
import { FollowButton } from '@/components/ui/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { OverflowButton } from '@/components/ui/overflow-button';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/show-action-menu';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export function ArtistActions({ artist }: { artist: ArtistProfileResponse }) {
  const followArtist = useFollowArtist(artist.slug);
  const { isPlaying, shuffleEnabled, toggleShuffle, togglePlay } = useArtistPlayback(artist);

  function previewClip() {
    const previewedClip = artist.clips[0];
    Alert.alert(previewedClip?.title ?? artist.name, previewedClip?.durationLabel);
  }

  function openArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () => followArtist.mutate(!artist.isFollowing),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.row}>
        <HapticPressable
          accessibilityLabel={`Preview ${artist.name} clip`}
          hitSlop={6}
          onPress={previewClip}
          style={styles.clipFrame}
        >
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.clipImage} />
        </HapticPressable>
        <View style={styles.follow}>
          <FollowButton artistSlug={artist.slug} artistName={artist.name} isFollowing={artist.isFollowing} />
        </View>
        <OverflowButton accessibilityLabel={`More options for ${artist.name}`} onPress={openArtistMenu} />

        <View style={styles.spacer} />
        <HapticPressable
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          onPress={toggleShuffle}
          style={styles.shuffle}
        >
          <SymbolView name="shuffle" tintColor={shuffleEnabled ? colors.accent : colors.textSecondary} size={26} />
        </HapticPressable>
        <HapticPressable
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          accessibilityState={{ selected: isPlaying }}
          onPress={togglePlay}
          style={styles.play}
        >
          <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} tintColor={colors.onAccent} size={19} />
        </HapticPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  listeners: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  clipFrame: {
    width: 32,
    height: 40,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    borderRadius: 7,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  clipImage: {
    width: '100%',
    height: '100%',
  },
  follow: {
    marginLeft: 24,
    marginRight: 14,
  },
  spacer: {
    flex: 1,
  },
  shuffle: {
    width: 44,
    height: 44,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
});
