import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverSectionProps {
  cards: DiscoverCard[];
}

export function DiscoverSection({ cards }: DiscoverSectionProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Discover something new
      </Text>

      <View style={styles.cardRow}>
        {cards.map((card) => (
          <DiscoverCardLink key={card.id} card={card} />
        ))}
      </View>
    </View>
  );
}

interface DiscoverCardLinkProps {
  card: DiscoverCard;
}

function DiscoverCardLink({ card }: DiscoverCardLinkProps) {
  return (
    <HapticPressable
      accessibilityLabel={card.title}
      onPress={() =>
        router.push({ pathname: '/search/results', params: { q: card.query } })
      }
      style={styles.card}
    >
      <Image
        contentFit="cover"
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[`${colors.background}00`, `${colors.background}99`]}
        pointerEvents="none"
        style={styles.cardScrim}
      />
      <Text style={styles.cardTitle}>{card.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.xl,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  card: {
    flex: 1,
    aspectRatio: 110 / 191,
    justifyContent: 'flex-end',
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  cardScrim: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: '40%',
  },
  cardTitle: {
    ...typography.captionStrong,
    color: colors.textPrimary,
  },
});
