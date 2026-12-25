import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

interface FeaturingCarouselProps {
  section: FeaturingSection;
  onPressCard: (artistSlug: string) => void;
}

export function FeaturingCarousel({
  section,
  onPressCard,
}: FeaturingCarouselProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{section.heading}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.cardsContent}
      >
        {section.items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={() => onPressCard(item.artistSlug)}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={styles.artwork}
              contentFit="cover"
            />
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  cardsContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  card: {
    width: 128,
  },
  cardPressed: {
    opacity: 0.78,
  },
  artwork: {
    width: 128,
    height: 128,
    borderRadius: radius.xs,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.sm,
    lineHeight: 17,
  },
});
