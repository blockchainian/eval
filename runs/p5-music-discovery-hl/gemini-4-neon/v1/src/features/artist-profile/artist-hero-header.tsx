import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { AssetKey } from '@/types/music';

interface ArtistHeroHeaderProps {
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

  return (
    <View style={styles.container}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />

      <LinearGradient
        colors={['transparent', 'rgba(17,17,17,0.5)', '#111111']}
        locations={[0.45, 0.82, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <Pressable
        testID="artist-back-button"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onPressBack}
        style={({ pressed }) => [
          styles.backButton,
          { top: insets.top + 4 },
          pressed && styles.backButtonPressed,
        ]}
      >
        <SymbolView
          name="chevron.left"
          tintColor={colors.white}
          size={22}
          weight="semibold"
        />
      </Pressable>

      <View style={styles.titleContainer}>
        <Text style={styles.artistName} numberOfLines={2}>
          {artistName}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 326,
    width: '100%',
    justifyContent: 'flex-end',
    backgroundColor: colors.artistBackground,
  },
  backButton: {
    position: 'absolute',
    left: spacing.sm,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  titleContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 10,
  },
  artistName: {
    fontSize: 46,
    fontWeight: '800',
    letterSpacing: -1.0,
    lineHeight: 50,
    color: colors.textPrimary,
  },
});
