import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SectionTitle } from '@/components/ui/section-title';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

export interface FeaturingShelfProps {
  section: FeaturingSection;
  onOpen: (item: FeaturingPlaylistItem) => void;
}

const CARD_SIZE = 113;

export function FeaturingShelf({ section, onOpen }: FeaturingShelfProps) {
  return (
    <View style={styles.container}>
      <SectionTitle style={styles.heading}>{section.heading}</SectionTitle>
      <FlatList
        horizontal
        data={section.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Tappable
            testID={`featuring-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
            hitSlop={0}
            onPress={() => onOpen(item)}
            style={styles.card}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={styles.cover}
              contentFit="cover"
              accessible={false}
            />
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
          </Tappable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    marginHorizontal: -spacing.lg,
  },
  heading: {
    paddingHorizontal: spacing.lg,
  },
  list: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    width: CARD_SIZE,
    gap: spacing.sm,
  },
  cover: {
    width: CARD_SIZE,
    height: CARD_SIZE,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
