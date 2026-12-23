import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

interface FeaturingCarouselProps {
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
        contentContainerStyle={styles.playlistRow}
        renderItem={({ item: playlist }) => (
          <View
            accessible
            accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
            style={styles.playlist}
          >
            <Image
              source={IMAGE_ASSETS[playlist.imageKey]}
              style={styles.cover}
              contentFit="cover"
            />
            <Text numberOfLines={2} style={styles.playlistTitle}>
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
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
  },
  playlistRow: {
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  playlist: {
    width: 114,
    gap: spacing.sm,
  },
  cover: {
    width: 114,
    height: 114,
  },
  playlistTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
});
