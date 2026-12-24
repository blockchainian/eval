import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCardButtonProps {
  card: DiscoverCard;
  onPress: () => void;
}

export function DiscoverCardButton({ card, onPress }: DiscoverCardButtonProps) {
  return (
    <HapticPressable
      testID={`discover-card-${card.id}`}
      accessibilityLabel={card.title}
      onPress={onPress}
      style={styles.card}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        contentFit="cover"
        accessible={false}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.label}>{card.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 110,
    minHeight: 191,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    justifyContent: 'flex-end',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  label: {
    ...typography.caption,
    fontWeight: '700',
    letterSpacing: -0.1,
    color: colors.textPrimary,
  },
});
