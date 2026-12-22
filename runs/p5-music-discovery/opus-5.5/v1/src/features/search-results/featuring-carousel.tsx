import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

const COVER_SIZE = 114;

export interface FeaturingCarouselProps {
  section: FeaturingSection;
}

export function FeaturingCarousel({ section }: FeaturingCarouselProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.heading} accessibilityRole="header">
        {section.heading}
      </Text>
      <FlatList
        horizontal
        data={section.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View
            style={styles.item}
            accessible
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              contentFit="cover"
              accessible={false}
              style={styles.cover}
            />
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
  },
  list: {
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  item: {
    width: COVER_SIZE,
    gap: spacing.sm,
  },
  cover: {
    width: COVER_SIZE,
    height: COVER_SIZE,
    borderRadius: radius.xs,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
