import { StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { TiltedArtwork } from '@/features/discover/tilted-artwork';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseAllCardProps {
  category: BrowseCategoryTile;
  onPress: () => void;
}

export function BrowseAllCard({ category, onPress }: BrowseAllCardProps) {
  return (
    <FeedbackPressable
      accessibilityLabel={category.title}
      hapticFeedback="selection"
      onPress={onPress}
      style={[styles.card, { backgroundColor: category.backgroundColor }]}
    >
      <LinearGradient
        colors={['transparent', 'rgba(20, 17, 21, 0.7)']}
        style={StyleSheet.absoluteFill}
      />
      <TiltedArtwork imageKey={category.imageKey} />
      <Text maxFontSizeMultiplier={1.3} style={styles.title}>
        {category.title}
      </Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 107,
    overflow: 'hidden',
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
