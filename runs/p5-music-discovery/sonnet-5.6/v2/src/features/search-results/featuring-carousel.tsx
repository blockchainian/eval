import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { FeaturingSection } from '@/types/music';

export function FeaturingCarousel({ section }: { section: FeaturingSection }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {section.heading}
      </Text>

      <FlatList
        horizontal
        data={section.items}
        keyExtractor={(playlist) => playlist.id}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        renderItem={({ item: playlist }) => (
          <View accessible accessibilityLabel={playlist.title} style={styles.playlist}>
            <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.cover} contentFit="cover" />
            <Text style={styles.title} numberOfLines={2}>
              {playlist.title}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 12,
    paddingVertical: 12,
  },
  heading: {
    paddingHorizontal: 16,
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  list: {
    gap: 14,
    paddingHorizontal: 16,
  },
  playlist: {
    width: 114,
    gap: 8,
  },
  cover: {
    width: 114,
    height: 114,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
});
