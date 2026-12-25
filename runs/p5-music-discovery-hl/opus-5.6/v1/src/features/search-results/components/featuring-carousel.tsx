import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

function FeaturingPlaylistCard({ playlist }: { playlist: FeaturingPlaylistItem }) {
  return (
    <View
      accessible
      accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
      testID={`featuring-${playlist.id}`}
      style={styles.card}
    >
      <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.artwork} />
      <Text numberOfLines={2} style={styles.title}>
        {playlist.title}
      </Text>
    </View>
  );
}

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
        renderItem={({ item: playlist }) => <FeaturingPlaylistCard playlist={playlist} />}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.cards}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
  },
  cards: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: 113,
    gap: spacing.sm,
  },
  artwork: {
    width: 113,
    height: 113,
  },
  title: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
