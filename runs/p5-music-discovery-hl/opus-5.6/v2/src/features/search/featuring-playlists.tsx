import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SectionHeading } from '@/components/ui/section-heading';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

interface FeaturingPlaylistsProps {
  featuring: FeaturingSection;
}

export function FeaturingPlaylists({ featuring }: FeaturingPlaylistsProps) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <SectionHeading title={featuring.heading} />
      </View>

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
              style={styles.cover}
              contentFit="cover"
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

const COVER_SIZE = 113;

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  heading: {
    paddingHorizontal: layout.screenPadding,
  },
  playlists: {
    gap: spacing.lg,
    paddingHorizontal: layout.screenPadding,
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
    ...typography.label,
    lineHeight: 18,
    color: colors.textPrimary,
  },
});
