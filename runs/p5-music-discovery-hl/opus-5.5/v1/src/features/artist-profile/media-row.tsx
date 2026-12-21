import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface MediaRowProps {
  title: string;
  detail: string;
  imageKey: AssetKey;
  shape: 'portrait' | 'square';
  onPress?: () => void;
  testID?: string;
}

/**
 * Artwork + two-line text row used by the Clips and Merch tabs.
 */
export function MediaRow({
  title,
  detail,
  imageKey,
  shape,
  onPress,
  testID,
}: MediaRowProps) {
  const content = (
    <>
      <Image
        source={IMAGE_ASSETS[imageKey]}
        style={shape === 'portrait' ? styles.portrait : styles.square}
        contentFit="cover"
        accessible={false}
      />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View
        testID={testID}
        style={styles.row}
        accessible
        accessibilityLabel={`${title}, ${detail}`}
      >
        {content}
      </View>
    );
  }

  return (
    <Tappable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
      hitSlop={0}
      onPress={onPress}
      style={styles.row}
    >
      {content}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  portrait: {
    width: 48,
    height: 64,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  square: {
    width: 64,
    height: 64,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  detail: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
