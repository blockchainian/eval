import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LoadState } from '@/components/controls';
import { searchCatalog } from '@/lib/api/client';
import type { SearchFilterKey } from '@/types/music';
import { ResultRow, SearchHighlights } from './search-matches';

export default function SearchResults() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  return <CatalogSearch key={q} initialQuery={q} />;
}

function CatalogSearch({ initialQuery }: { initialQuery: string }) {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const term = query.trim();
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['search', term, filter],
    queryFn: () => searchCatalog(term, filter),
    placeholderData: (previous) => previous,
  });
  const matches = isPlaceholderData ? undefined : data;
  const empty = !matches?.topArtist && !matches?.featuring && !matches?.upcomingEvent;

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.form}>
          <View style={styles.field}>
            <TextInput
              ref={input}
              accessibilityLabel="Search"
              value={query}
              autoFocus={!initialQuery.trim()}
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setQuery}
              returnKeyType="search"
              style={styles.input}
              placeholder="Search"
              placeholderTextColor="#bbb"
            />
            {query.length > 0 && (
              <Button
                style={styles.clear}
                hitSlop={6}
                accessibilityLabel="Clear search"
                onPress={() => {
                  setQuery('');
                  input.current?.focus();
                }}
              >
                <SymbolView name="xmark" size={16} tintColor="#bbb" />
              </Button>
            )}
          </View>
          <Button hitSlop={6} onPress={() => router.dismissTo('/search')}>
            <Text style={styles.label}>Cancel</Text>
          </Button>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filters}
        >
          {data?.filters.map((option) => {
            const active = option.key === filter;
            return (
              <Button
                key={option.key}
                hitSlop={{ top: 6, bottom: 6 }}
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.active]}
                onPress={() => setFilter(active ? 'all' : option.key)}
              >
                <Text style={[styles.label, active && { color: 'black' }]}>{option.label}</Text>
              </Button>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      {!matches ? (
        <LoadState error={error} retry={refetch} />
      ) : (
        <FlatList
          key={JSON.stringify([term, filter])}
          data={matches.results}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.matches}
          ListHeaderComponent={<SearchHighlights {...matches} />}
          renderItem={({ item }) => <ResultRow result={item} />}
          ListEmptyComponent={
            empty ? (
              <Text style={styles.empty}>{term ? 'No results found' : 'Search for music'}</Text>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#141115' },
  header: { backgroundColor: '#211e21', flexShrink: 0 },
  form: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 16,
    paddingTop: 8,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#373438',
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  input: { flex: 1, paddingLeft: 11, minHeight: 32, color: 'white', fontSize: 16 },
  clear: { width: 34, height: 32, alignItems: 'center', justifyContent: 'center' },
  filters: { gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  chip: {
    borderRadius: 20,
    backgroundColor: '#403e41',
    paddingHorizontal: 16,
    minHeight: 32,
    justifyContent: 'center',
  },
  active: { backgroundColor: '#1ed860' },
  label: { color: 'white', fontSize: 13, letterSpacing: -0.1 },
  matches: { paddingTop: 8, paddingBottom: 120 },
  empty: { color: '#bbb', textAlign: 'center', marginTop: 36 },
});
