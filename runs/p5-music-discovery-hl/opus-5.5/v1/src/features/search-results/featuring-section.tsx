import { Image } from 'expo-image';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { FeaturingSection as FeaturingSectionData } from '@/types/music';

const CARD_SIZE = 113;

export function FeaturingSection({ section }: { section: FeaturingSectionData }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {section.heading}
      </Text>
      <FlatList
        horizontal
        data={section.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View
            style={styles.card}
            accessible
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={styles.artwork}
              contentFit="cover"
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenPadding,
  },
  list: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing.lg,
  },
  card: {
    width: CARD_SIZE,
    gap: spacing.sm,
  },
  artwork: {
    width: CARD_SIZE,
    height: CARD_SIZE,
  },
  title: {
    ...typography.cardTitle,
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 17,
  },
});
