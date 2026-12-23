import { StyleSheet, Text } from 'react-native';
import { PressableCard } from '@/components/ui/pressable-card';
import { TiltedArtwork } from '@/features/search-home/components/tilted-artwork';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface StartBrowsingCardProps {
  tile: BrowseCategoryTile;
  width: number;
  onPress: () => void;
}

export function StartBrowsingCard({
  tile,
  width,
  onPress,
}: StartBrowsingCardProps) {
  return (
    <PressableCard
      accessibilityLabel={tile.title}
      onPress={onPress}
      style={[styles.card, { width, backgroundColor: tile.backgroundColor }]}
    >
      <TiltedArtwork imageKey={tile.imageKey} size={64} />
      <Text maxFontSizeMultiplier={1.25} style={styles.title}>
        {tile.title}
      </Text>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 66,
    overflow: 'hidden',
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  title: {
    ...typography.rowTitle,
    fontWeight: '700',
    marginRight: 28,
    color: colors.textPrimary,
  },
});
