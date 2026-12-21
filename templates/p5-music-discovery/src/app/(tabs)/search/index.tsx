import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PillButton } from '@/components/ui/pill-button';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';

export default function SearchDiscoverScreen() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <Text style={styles.title}>Search</Text>

        {isLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : error ? (
          <Text style={styles.errorText}>
            Unable to load discover feed from mock API.
          </Text>
        ) : data ? (
          <View style={styles.card}>
            <Image
              source={IMAGE_ASSETS[data.startBrowsing[0]?.imageKey ?? 'browse-music']}
              style={styles.cover}
              contentFit="cover"
            />
            <Text style={styles.placeholderText}>{data.searchPlaceholder}</Text>
            <PillButton
              label="Try searching Laufey"
              onPress={() => {
                router.push({
                  pathname: '/search/results',
                  params: { q: 'laufey' },
                });
              }}
            />
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  cover: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
  },
  placeholderText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
