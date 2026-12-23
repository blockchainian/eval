import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, layout, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtistHeroHeaderProps {
  artistName: string;
  heroImageKey: AssetKey;
  onGoBack: () => void;
}

export function ArtistHeroHeader({
  artistName,
  heroImageKey,
  onGoBack,
}: ArtistHeroHeaderProps) {
  const insets = useSafeAreaInsets();

  function handleBackPress() {
    triggerSelectionHaptic();
    onGoBack();
  }

  return (
    <View style={styles.heroContainer}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />

      <LinearGradient
        colors={['rgba(17, 17, 17, 0.25)', 'transparent', 'rgba(17, 17, 17, 0.55)', colors.artistBackground]}
        locations={[0, 0.28, 0.72, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <PressableScale
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={handleBackPress}
        style={[styles.backButton, { top: Math.max(insets.top, 12) + 4 }]}
        activeScale={0.9}
      >
        <SymbolView
          name="chevron.left"
          tintColor={colors.textPrimary}
          size={22}
          weight="semibold"
        />
      </PressableScale>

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
  heroContainer: {
    width: '100%',
    height: 318,
    justifyContent: 'flex-end',
    backgroundColor: colors.artistBackground,
  },
  backButton: {
    position: 'absolute',
    left: 10,
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistName: {
    ...typography.heroTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenHorizontalPadding,
    paddingBottom: 6,
  },
});
