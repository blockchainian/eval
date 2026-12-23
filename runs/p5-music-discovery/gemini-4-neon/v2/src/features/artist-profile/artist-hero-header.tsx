import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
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
  const handleBackPress = () => {
    triggerSelectionHaptic();
    onPressBack();
  };

  return (
    <View style={styles.heroContainer}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition="top"
      />

      <LinearGradient
        colors={[
          'rgba(17, 17, 17, 0.25)',
          'rgba(17, 17, 17, 0)',
          'rgba(17, 17, 17, 0.55)',
          colors.artistCanvas,
        ]}
        locations={[0, 0.35, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Pressable
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={handleBackPress}
        style={({ pressed }) => [
          styles.backButton,
          { top: topInset + 6 },
          pressed && styles.backButtonPressed,
        ]}
      >
        <View style={styles.backCircle}>
          <SymbolView
            name="chevron.left"
            size={18}
            tintColor={colors.textPrimary}
          />
        </View>
      </Pressable>

      <View style={styles.titleContainer}>
        <Text
          testID="artist-hero-name"
          style={styles.heroTitle}
          accessibilityRole="header"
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
    justifyContent: 'flex-end',
    backgroundColor: colors.artistCanvas,
  },
  backButton: {
    position: 'absolute',
    left: 10,
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  backCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(17, 17, 17, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 6,
  },
  heroTitle: {
    ...typography.artistHeroTitle,
    color: colors.textPrimary,
  },
});
