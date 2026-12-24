import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowButton } from '@/components/library-controls';
import { Action } from '@/components/ui/action';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

function openArtistMenu(artist: ArtistProfileResponse) {
  Alert.alert(artist.name, undefined, [
    {
      text: 'Share',
      onPress: async () => {
        try {
          await Share.share({
            message: artist.name,
            url: `p5music://search/artist/${encodeURIComponent(artist.slug)}`,
          });
        } catch {
          Alert.alert('Unable to share artist.');
        }
      },
    },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

export function ArtistBackButton() {
  const { top } = useSafeAreaInsets();

  return (
    <Action
      label="Back"
      style={[styles.back, { top: top + 4 }]}
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/search');
        }
      }}
    >
      <SymbolView name="chevron.left" tintColor="white" size={21} weight="semibold" />
    </Action>
  );
}

interface ArtistHeaderProps {
  artist: ArtistProfileResponse;
  onTogglePlay: () => void;
  onToggleShuffle: () => void;
}

export function ArtistHeader({ artist, onTogglePlay, onToggleShuffle }: ArtistHeaderProps) {
  const { shuffleEnabled, isPlaying } = artist.playback;
  const preview = artist.clips[0];

  return (
    <>
      <View style={styles.hero}>
        <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['transparent', '#11111155', '#111111']}
          locations={[0, 0.55, 1]}
          style={styles.fade}
        />
        <ArtistBackButton />
        <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
      </View>

      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.actions}>
        <Action
          label="Preview clip"
          style={styles.frame}
          onPress={() => Alert.alert(preview.title, preview.durationLabel)}
          disabled={!preview}
        >
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.thumbnail} />
        </Action>
        <FollowButton artist={artist} compact />
        <Action label={`More options for ${artist.name}`} style={styles.icon} onPress={() => openArtistMenu(artist)}>
          <SymbolView name="ellipsis" tintColor={colors.textSecondary} size={21} />
        </Action>

        <Action
          label="Shuffle"
          accessibilityRole="switch"
          accessibilityState={{ checked: shuffleEnabled }}
          onPress={onToggleShuffle}
          style={[styles.icon, styles.shuffle]}
        >
          <SymbolView name="shuffle" size={25} tintColor={shuffleEnabled ? colors.accent : colors.textSecondary} />
        </Action>
        <Action label={isPlaying ? 'Pause' : 'Play'} onPress={onTogglePlay} style={styles.play}>
          <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={23} tintColor="black" />
        </Action>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 318, justifyContent: 'flex-end' },
  fade: { ...StyleSheet.absoluteFill, top: '50%' },
  back: {
    position: 'absolute',
    left: 16,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#11111188',
    borderRadius: 17,
    borderCurve: 'continuous',
  },
  name: {
    marginHorizontal: 16,
    marginBottom: 7,
    color: colors.textPrimary,
    fontSize: 52,
    fontWeight: '800',
    letterSpacing: -1.8,
  },
  listeners: {
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    fontSize: 14,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    columnGap: 14,
    flexWrap: 'wrap',
  },
  frame: {
    borderWidth: 2,
    borderColor: colors.textSecondary,
    borderRadius: 6,
    borderCurve: 'continuous',
    padding: 2,
  },
  thumbnail: { width: 24, height: 32, borderRadius: 3, borderCurve: 'continuous' },
  icon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  shuffle: { marginLeft: 'auto' },
  play: {
    width: 49,
    height: 49,
    borderRadius: 25,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
});
