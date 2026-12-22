import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { FeaturingSection } from '@/types/music';

export interface SearchFeaturingCarouselProps {
  featuring: FeaturingSection;
  onOpenArtist: (slug: string) => void;
}

export function SearchFeaturingCarousel({
  featuring,
  onOpenArtist,
}: SearchFeaturingCarouselProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        {featuring.heading}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carouselContent}
        keyboardShouldPersistTaps="handled"
      >
        {featuring.items.map((playlist) => (
          <PressableScale
            key={playlist.id}
            testID={`featuring-card-${playlist.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
            onPress={() => {
              triggerSelectionHaptic();
              onOpenArtist(playlist.artistSlug);
            }}
            style={styles.card}
          >
            <Image
              source={IMAGE_ASSETS[playlist.imageKey]}
              style={styles.artwork}
              contentFit="cover"
              accessible={false}
            />
            <Text style={styles.title} numberOfLines={2}>
              {playlist.title}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 14,
    marginBottom: 18,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenHorizontalPadding,
    marginBottom: 12,
  },
  carouselContent: {
    paddingHorizontal: layout.screenHorizontalPadding,
    gap: spacing.md,
  },
  card: {
    width: 114,
    gap: 8,
  },
  artwork: {
    width: 114,
    height: 114,
    borderRadius: radius.xs,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
    color: colors.textPrimary,
  },
});
