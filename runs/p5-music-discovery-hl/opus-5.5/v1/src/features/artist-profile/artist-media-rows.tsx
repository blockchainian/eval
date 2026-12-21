import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ArtistClip, ArtistMerchItem } from '@/types/music';

export function ClipRow({ clip, onPress }: { clip: ArtistClip; onPress: () => void }) {
  return (
    <HapticPressable
      testID={`clip-row-${clip.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      accessibilityHint="Opens clip preview"
      onPress={onPress}
      style={styles.row}
    >
      <View>
        <Image
          source={IMAGE_ASSETS[clip.imageKey]}
          style={styles.artwork}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
        <View style={styles.playBadge}>
          <SymbolView name="play.fill" size={12} tintColor={colors.textPrimary} />
        </View>
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {clip.title}
        </Text>
        <Text style={[styles.subtitle, styles.tabular]}>{clip.durationLabel}</Text>
      </View>
    </HapticPressable>
  );
}

export function MerchRow({ item }: { item: ArtistMerchItem }) {
  return (
    <View
      testID={`merch-row-${item.id}`}
      style={styles.row}
      accessible
      accessibilityLabel={`${item.title}, ${item.priceDisplay}`}
    >
      <Image
        source={IMAGE_ASSETS[item.imageKey]}
        style={[styles.artwork, styles.merchArtwork]}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.subtitle, styles.tabular]}>{item.priceDisplay}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  artwork: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  merchArtwork: {
    borderRadius: radius.md,
  },
  playBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: radius.xs,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
