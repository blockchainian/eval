import { Image } from 'expo-image';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { FeaturingSection } from '@/types/music';

export function FeaturingCarousel({ featuring }: { featuring: FeaturingSection }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(playlist) => playlist.id}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
        renderItem={({ item: playlist }) => (
          <View style={styles.card}>
            <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.cover} />
            <Text numberOfLines={2} style={styles.title}>{playlist.title}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  heading: {
    paddingHorizontal: 16,
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  carousel: {
    paddingHorizontal: 16,
    gap: 14,
  },
  card: {
    width: 114,
    gap: 6,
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
