import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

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
        renderItem={({ item: playlist }) => (
          <FeaturingPlaylistCard playlist={playlist} />
        )}
        contentContainerStyle={styles.playlistCards}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

function FeaturingPlaylistCard({
  playlist,
}: {
  playlist: FeaturingPlaylistItem;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
      style={styles.playlistCard}
    >
      <Image
        source={IMAGE_ASSETS[playlist.imageKey]}
        contentFit="cover"
        style={styles.playlistCover}
      />
      <Text numberOfLines={2} style={styles.playlistTitle}>
        {playlist.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  heading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  playlistCards: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  playlistCard: {
    width: 113,
    gap: spacing.sm,
  },
  playlistCover: {
    width: 113,
    height: 113,
  },
  playlistTitle: {
    ...typography.captionStrong,
    color: colors.textPrimary,
  },
});
