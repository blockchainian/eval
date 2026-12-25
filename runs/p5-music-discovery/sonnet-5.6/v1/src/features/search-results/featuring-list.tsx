import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { FeaturingSection } from '@/types/music';

export function FeaturingList({ section }: { section: FeaturingSection }) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.heading}>
        {section.heading}
      </Text>
      <FlatList
        horizontal
        contentContainerStyle={styles.list}
        data={section.items}
        keyExtractor={(playlist) => playlist.id}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item: playlist }) => (
          <View accessible accessibilityLabel={playlist.title} style={styles.card}>
            <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.cover} />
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
  container: {
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  heading: {
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    width: 113,
    gap: spacing.sm,
  },
  cover: {
    width: 113,
    height: 113,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
});
