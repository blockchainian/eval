import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchArtistProfile } from '@/lib/api/client';
import { colors, spacing, typography } from '@/theme';

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const artistSlug = typeof slug === 'string' ? slug : 'laufey';

  const { data, isLoading, error } = useQuery({
    queryKey: ['artist', artistSlug],
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {isLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : error ? (
          <Text style={styles.subtitle}>Unable to load artist profile.</Text>
        ) : data ? (
          <View style={styles.header}>
            <Text style={styles.name}>{data.name}</Text>
            <Text style={styles.subtitle}>{data.monthlyListenersLabel}</Text>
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
  },
  header: {
    gap: spacing.xs,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
