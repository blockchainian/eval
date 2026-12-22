import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { TiltedArtwork } from '@/features/discover/tilted-artwork';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface StartBrowsingCardProps {
  category: BrowseCategoryTile;
  onPress: () => void;
}

export function StartBrowsingCard({
  category,
  onPress,
}: StartBrowsingCardProps) {
  return (
    <FeedbackPressable
      accessibilityLabel={category.title}
      hapticFeedback="selection"
      onPress={onPress}
      style={[styles.card, { backgroundColor: category.backgroundColor }]}
    >
      <TiltedArtwork imageKey={category.imageKey} />
      <Text maxFontSizeMultiplier={1.1} style={styles.title}>
        {category.title}
      </Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 66,
    overflow: 'hidden',
    padding: spacing.md,
    paddingRight: 56,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
