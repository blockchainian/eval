import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PillButton } from '@/components/ui/pill-button';
import { searchCatalog } from '@/lib/api/client';
import { colors, radius, spacing, typography } from '@/theme';

export default function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const query = typeof q === 'string' ? q : '';

  const { data, isLoading, error } = useQuery({
    queryKey: ['search', query],
    queryFn: () => searchCatalog(query),
    enabled: query.trim().length > 0,
  });

  const primaryTitle =
    data?.topArtist?.name ?? data?.results[0]?.title ?? 'No results';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <Text style={styles.title}>Results for &ldquo;{query}&rdquo;</Text>

        {isLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : error ? (
          <Text style={styles.subtitle}>Unable to load search results.</Text>
        ) : data ? (
          <View style={styles.card}>
            <Text style={styles.resultTitle}>{primaryTitle}</Text>
            <PillButton
              label="Open Laufey profile"
              onPress={() => {
                router.push({
                  pathname: '/search/artist/[slug]',
                  params: { slug: 'laufey' },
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
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  resultTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
