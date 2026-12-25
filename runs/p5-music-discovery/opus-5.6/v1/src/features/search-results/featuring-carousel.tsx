import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

export interface FeaturingCarouselProps {
  featuring: FeaturingSection;
}

export function FeaturingCarousel({ featuring }: FeaturingCarouselProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {featuring.heading}
      </Text>

      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(playlist) => playlist.id}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.covers}
        renderItem={({ item: playlist }) => (
          <View
            accessible
            accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
            style={styles.card}
          >
            <Image
              source={IMAGE_ASSETS[playlist.imageKey]}
              contentFit="cover"
              style={styles.cover}
            />
            <Text numberOfLines={2} style={styles.title}>
              {playlist.title}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  covers: {
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: 114,
    gap: spacing.sm,
  },
  cover: {
    width: 114,
    height: 114,
  },
  title: {
    ...typography.caption,
    color: colors.textPrimary,
  },
});
