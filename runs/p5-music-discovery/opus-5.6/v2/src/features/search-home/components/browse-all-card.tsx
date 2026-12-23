import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text } from 'react-native';
import { PressableCard } from '@/components/ui/pressable-card';
import { TiltedArtwork } from '@/features/search-home/components/tilted-artwork';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseAllCardProps {
  tile: BrowseCategoryTile;
  width: number;
  onPress: () => void;
}

export function BrowseAllCard({ tile, width, onPress }: BrowseAllCardProps) {
  return (
    <PressableCard
      accessibilityLabel={tile.title}
      onPress={onPress}
      style={[styles.card, { width, backgroundColor: tile.backgroundColor }]}
    >
      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.5)']}
        style={StyleSheet.absoluteFill}
      />
      <TiltedArtwork imageKey={tile.imageKey} size={72} />
      <Text maxFontSizeMultiplier={1.25} style={styles.title}>
        {tile.title}
      </Text>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 107,
    overflow: 'hidden',
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  title: {
    ...typography.rowTitle,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
