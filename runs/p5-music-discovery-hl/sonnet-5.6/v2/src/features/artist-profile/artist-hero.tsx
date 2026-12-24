import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { AssetKey } from '@/types/music';

export function ArtistBackButton() {
  const insets = useSafeAreaInsets();

  function leaveArtist() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  return (
    <HapticPressable
      accessibilityLabel="Back"
      onPress={leaveArtist}
      style={[styles.backButton, { top: Math.max(insets.top - 13, 8) }]}
    >
      <SymbolView name="chevron.left" tintColor={colors.textPrimary} size={24} />
    </HapticPressable>
  );
}

export function ArtistHero({ artistName, heroImageKey }: { artistName: string; heroImageKey: AssetKey }) {
  return (
    <View style={styles.hero}>
      <Image source={IMAGE_ASSETS[heroImageKey]} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.5)']}
        locations={[0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={styles.name}>
        {artistName}
      </Text>
      <ArtistBackButton />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    aspectRatio: 1179 / 954,
  },
  name: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 8,
    color: colors.textPrimary,
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  backButton: {
    position: 'absolute',
    left: 9,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
