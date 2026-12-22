import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection } from '@/types/music';

export interface FeaturingCarouselProps {
  featuring: FeaturingSection;
  onPressItem: (item: FeaturingPlaylistItem) => void;
}

export function FeaturingCarousel({
  featuring,
  onPressItem,
}: FeaturingCarouselProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {featuring.heading}
      </Text>
      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={CarouselSeparator}
        renderItem={({ item }) => (
          <PressableScale
            testID={`featuring-card-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
            style={styles.card}
            onPress={() => {
              triggerSelectionHaptic();
              onPressItem(item);
            }}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={styles.cover}
              contentFit="cover"
              transition={120}
            />
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
          </PressableScale>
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
    paddingTop: 14,
    paddingBottom: 14,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: 12,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
  },
  separator: {
    width: 14,
  },
  card: {
    width: 114,
  },
  cover: {
    width: 114,
    height: 114,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    marginBottom: 8,
  },
  title: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
