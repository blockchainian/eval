import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

export interface FeaturingCarouselProps {
  section: FeaturingSection;
  onPressItem: (item: FeaturingPlaylistItem) => void;
}

export function FeaturingCarousel({
  section,
  onPressItem,
}: FeaturingCarouselProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        {section.heading}
      </Text>

      <FlatList
        horizontal
        data={section.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={CarouselSeparator}
        renderItem={({ item }) => (
          <Pressable
            testID={`featuring-item-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
            onPress={() => onPressItem(item)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={styles.cover}
              contentFit="cover"
            />
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

function CarouselSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  section: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
  },
  separator: {
    width: 14,
  },
  card: {
    width: 114,
    gap: 8,
  },
  pressed: {
    opacity: 0.78,
  },
  cover: {
    width: 114,
    height: 114,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textPrimary,
  },
});
