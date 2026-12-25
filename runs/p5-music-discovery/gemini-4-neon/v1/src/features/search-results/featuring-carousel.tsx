import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

export interface FeaturingCarouselProps {
  section: FeaturingSection;
  onPressItem: (artistSlug: string) => void;
}

export function FeaturingCarousel({
  section,
  onPressItem,
}: FeaturingCarouselProps) {
  const renderCard = ({ item }: { item: FeaturingPlaylistItem }) => {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.title}
        onPress={() => onPressItem(item.artistSlug)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.coverFrame}>
          <Image
            source={IMAGE_ASSETS[item.imageKey]}
            style={styles.coverImage}
            contentFit="cover"
            accessible={false}
          />
        </View>

        <Text style={styles.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading} accessibilityRole="header">
        {section.heading}
      </Text>

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        data={section.items}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    gap: 14,
  },
  card: {
    width: 114,
    gap: spacing.sm,
  },
  coverFrame: {
    width: 114,
    height: 114,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  cardTitle: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
});
