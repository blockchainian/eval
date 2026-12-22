import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtistHeroHeaderProps {
  name: string;
  heroImageKey: AssetKey;
  topInset: number;
  onPressBack: () => void;
}

export function ArtistHeroHeader({
  name,
  heroImageKey,
  topInset,
  onPressBack,
}: ArtistHeroHeaderProps) {
  return (
    <View style={styles.heroContainer}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition="top"
        transition={150}
      />

      <LinearGradient
        colors={['rgba(17, 17, 17, 0.45)', 'rgba(17, 17, 17, 0)']}
        locations={[0, 0.45]}
        style={styles.topScrim}
        pointerEvents="none"
      />

      <LinearGradient
        colors={[
          'rgba(17, 17, 17, 0)',
          'rgba(17, 17, 17, 0.45)',
          'rgba(17, 17, 17, 0.88)',
          colors.artistBackground,
        ]}
        locations={[0.35, 0.65, 0.88, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <Pressable
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        onPress={() => {
          triggerSelectionHaptic();
          onPressBack();
        }}
        style={({ pressed }) => [
          styles.backButton,
          { top: topInset + 8 },
          pressed && styles.pressed,
        ]}
      >
        <SymbolView
          name="chevron.left"
          tintColor={colors.textPrimary}
          size={20}
        />
      </Pressable>

      <View style={styles.titleContainer} pointerEvents="none">
        <Text
          testID="artist-hero-name"
          accessibilityRole="header"
          style={styles.artistName}
          numberOfLines={2}
        >
          {name}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroContainer: {
    width: '100%',
    height: 318,
    backgroundColor: colors.artistBackground,
    justifyContent: 'flex-end',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  backButton: {
    position: 'absolute',
    left: spacing.lg,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(17, 17, 17, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 8,
  },
  artistName: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
});
