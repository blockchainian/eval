import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

const HERO_HEIGHT = 318;

export interface ArtistHeroHeaderProps {
  artistName: string;
  heroImageKey: AssetKey;
  onPressBack: () => void;
}

export function ArtistHeroHeader({
  artistName,
  heroImageKey,
  onPressBack,
}: ArtistHeroHeaderProps) {
  const insets = useSafeAreaInsets();

  const handlePressBack = () => {
    triggerSelectionHaptic();
    onPressBack();
  };

  return (
    <View style={styles.container}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />

      <LinearGradient
        colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.45)', '#111111']}
        locations={[0, 0.58, 1]}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      <Pressable
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
        onPress={handlePressBack}
        style={({ pressed }) => [
          styles.backButton,
          { top: insets.top + spacing.sm },
          pressed && styles.backButtonPressed,
        ]}
      >
        <SymbolView
          name="chevron.left"
          size={18}
          tintColor={colors.textPrimary}
        />
      </Pressable>

      <Text
        style={styles.artistName}
        accessibilityRole="header"
        numberOfLines={2}
      >
        {artistName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: HERO_HEIGHT,
    backgroundColor: colors.artistBackground,
    overflow: 'hidden',
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 196,
  },
  backButton: {
    position: 'absolute',
    left: spacing.lg,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(17, 17, 17, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    opacity: 0.72,
  },
  artistName: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.md,
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
