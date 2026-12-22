import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

const COVER_SIZE = 114;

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
        renderItem={({ item }) => <FeaturingPlaylist playlist={item} />}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.playlistRow}
      />
    </View>
  );
}

function FeaturingPlaylist({ playlist }: { playlist: FeaturingPlaylistItem }) {
  return (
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
    paddingHorizontal: layout.screenGutter,
  },
  playlistRow: {
    gap: 14,
    paddingHorizontal: layout.screenGutter,
  },
  playlist: {
    width: COVER_SIZE,
    gap: spacing.sm,
  },
  cover: {
    width: COVER_SIZE,
    height: COVER_SIZE,
  },
  playlistTitle: {
    ...typography.caption,
    color: colors.textPrimary,
  },
});
