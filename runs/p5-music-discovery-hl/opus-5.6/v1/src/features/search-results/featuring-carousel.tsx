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
        contentContainerStyle={styles.playlists}
        renderItem={({ item: playlist }) => (
          <View
            accessible
            accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
            style={styles.playlist}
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
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    lineHeight: 24,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  playlists: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  playlist: {
    width: 113,
    gap: spacing.sm,
  },
  cover: {
    width: 113,
    height: 113,
  },
  title: {
    ...typography.captionStrong,
    lineHeight: 18,
    color: colors.textPrimary,
  },
});
