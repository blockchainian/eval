import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SearchHeader } from '@/features/search/search-header';
import { FeaturedResults, ResultRow } from '@/features/search/result-rows';
import { searchCatalog } from '@/lib/api/client';
import { colors } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

export default function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  return <SearchResults key={initialQuery} initialQuery={initialQuery} />;
}

function SearchResults({ initialQuery }: { initialQuery: string }) {
  const { bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const { data, isPlaceholderData, isError, refetch } = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // Keep filters mounted during a request, but never show stale matches.
  const matches = isPlaceholderData ? undefined : data;
  const hasFeatures = matches?.topArtist || matches?.upcomingEvent || matches?.featuring;

  return (
    <View style={styles.screen}>
      <SearchHeader
        query={query}
        autoFocus={!initialQuery}
        onChange={setQuery}
        filters={data?.filters}
        activeFilter={filter}
        onFilter={setFilter}
        onCancel={() => router.dismissTo('/search')}
      />
      <FlatList
        key={JSON.stringify([query, filter])}
        data={matches?.results}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingTop: 8, paddingBottom: bottom + 65 }}
        ListHeaderComponent={matches && <FeaturedResults response={matches} />}
        renderItem={({ item }) => <ResultRow item={item} />}
        ListEmptyComponent={hasFeatures ? undefined : (
          <View style={styles.status}>
            {isError ? (
              <>
                <Text accessibilityRole="alert" style={styles.message}>Unable to load search results.</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry"
                  onPress={() => void refetch()}
                  style={({ pressed }) => [styles.retry, pressed && { opacity: 0.6 }]}
                >
                  <Text style={styles.retryLabel}>Retry</Text>
                </Pressable>
              </>
            ) : matches ? (
              <Text style={styles.message}>{matches.query ? 'No results' : 'Search for music'}</Text>
            ) : (
              <ActivityIndicator accessibilityLabel="Searching" color={colors.accent} />
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  status: { marginTop: 60, alignItems: 'center', gap: 8 },
  message: { color: colors.textSecondary, fontSize: 16 },
  retry: { minHeight: 44, minWidth: 60, justifyContent: 'center', alignItems: 'center' },
  retryLabel: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
});
