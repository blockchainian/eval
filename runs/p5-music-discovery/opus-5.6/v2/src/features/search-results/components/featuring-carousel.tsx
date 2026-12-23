import { Image } from 'expo-image';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

const COVER_SIZE = 114;

export function FeaturingCarousel({ featuring }: { featuring: FeaturingSection }) {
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
        contentContainerStyle={styles.carousel}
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
    gap: 14,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  carousel: {
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  playlist: {
    width: COVER_SIZE,
    gap: spacing.sm,
  },
  cover: {
    width: COVER_SIZE,
    height: COVER_SIZE,
  },
  title: {
    ...typography.caption,
    color: colors.textPrimary,
  },
});
