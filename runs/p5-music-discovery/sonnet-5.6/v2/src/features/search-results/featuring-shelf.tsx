import { Image } from 'expo-image';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { FeaturingSection } from '@/types/music';

export interface FeaturingShelfProps {
  featuring: FeaturingSection;
}

export function FeaturingShelf({ featuring }: FeaturingShelfProps) {
  return (
    <View style={styles.shelf}>
      <Text accessibilityRole="header" style={styles.heading}>
        {featuring.heading}
      </Text>
      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(playlist) => playlist.id}
        renderItem={({ item }) => (
          <View
            accessible
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
            style={styles.card}
          >
            <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
            <Text numberOfLines={2} style={styles.title}>
              {item.title}
            </Text>
          </View>
        )}
        contentContainerStyle={styles.cardRow}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: {
    paddingTop: 21,
    paddingBottom: 11,
    gap: spacing.md,
  },
  heading: {
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  cardRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    width: 113,
    gap: 10,
  },
  cover: {
    width: 113,
    height: 113,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
});
