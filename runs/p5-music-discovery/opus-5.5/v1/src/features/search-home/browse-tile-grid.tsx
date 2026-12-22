import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const VARIANTS = {
  compact: { height: 66, rowGap: 14, artworkSize: 64 },
  tall: { height: 107, rowGap: 15, artworkSize: 80 },
} as const;

const COLUMN_GAP = 15;
const COLUMNS = 2;

export interface BrowseTileGridProps {
  tiles: BrowseCategoryTile[];
  variant: keyof typeof VARIANTS;
  onSelect: (tile: BrowseCategoryTile) => void;
}

function chunkRows<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }

  return rows;
}

/** Two-column grid of colored category cards with tilted artwork. */
export function BrowseTileGrid({ tiles, variant, onSelect }: BrowseTileGridProps) {
  const config = VARIANTS[variant];

  return (
    <View style={{ gap: config.rowGap }}>
      {chunkRows(tiles, COLUMNS).map((row) => (
        <View key={row.map((tile) => tile.id).join('|')} style={styles.row}>
          {row.map((tile) => (
            <PressableScale
              key={tile.id}
              accessibilityRole="button"
              accessibilityLabel={tile.title}
              onPress={() => onSelect(tile)}
              style={[
                styles.tile,
                { height: config.height, backgroundColor: tile.backgroundColor },
              ]}
            >
              {variant === 'tall' ? (
                <LinearGradient
                  colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Text style={styles.title} numberOfLines={2}>
                {tile.title}
              </Text>
              <Image
                source={IMAGE_ASSETS[tile.imageKey]}
                contentFit="cover"
                accessible={false}
                style={[
                  styles.artwork,
                  {
                    width: config.artworkSize,
                    height: config.artworkSize,
                    right: -config.artworkSize * 0.18,
                    bottom: -config.artworkSize * 0.08,
                  },
                ]}
              />
            </PressableScale>
          ))}
          {row.length < COLUMNS ? <View style={styles.spacer} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: COLUMN_GAP,
  },
  tile: {
    flex: 1,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: 12,
  },
  spacer: {
    flex: 1,
  },
  title: {
    ...typography.label,
    fontSize: 15,
    color: colors.textPrimary,
    maxWidth: '72%',
    zIndex: 1,
  },
  artwork: {
    position: 'absolute',
    borderRadius: radius.xs,
    transform: [{ rotate: '25deg' }],
  },
});
