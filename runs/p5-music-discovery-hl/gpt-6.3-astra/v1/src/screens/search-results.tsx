import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action } from '@/components/ui/action';
import { CatalogRow, SearchHighlights } from '@/features/search/search-items';
import { searchCatalog } from '@/lib/api/client';
import { colors } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

export default function SearchResultsScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState(q);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const search = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // Keep the filter bar stable while replacing results for a new query.
  const data = search.isPlaceholderData ? undefined : search.data;
  const hasHighlights = data?.topArtist || data?.upcomingEvent || data?.featuring;

  function changeQuery(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setFilter('all');
    }
  }

  function renderEmpty() {
    if (search.isError) {
      return (
        <View style={styles.message}>
          <Text accessibilityRole="alert" style={styles.label}>Unable to load search results.</Text>
          <Action onPress={() => search.refetch()} style={styles.retry}>
            <Text style={styles.label}>Retry</Text>
          </Action>
        </View>
      );
    }
    if (!data) {
      return <ActivityIndicator style={styles.message} color={colors.textSecondary} />;
    }
    if (hasHighlights) {
      return undefined;
    }
    return (
      <Text style={[styles.label, styles.message]}>
        {data.query ? 'No results' : 'Search for music'}
      </Text>
    );
  }

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.bar}>
          <View style={styles.field}>
            <TextInput
              ref={input}
              accessibilityLabel="Search"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus={!q}
              returnKeyType="search"
              value={query}
              onChangeText={changeQuery}
              style={styles.input}
              hitSlop={6}
            />
            {!!query && (
              <Action
                accessibilityLabel="Clear search"
                hitSlop={13}
                onPress={() => {
                  changeQuery('');
                  input.current?.focus();
                }}
              >
                <SymbolView name="xmark" size={18} tintColor={colors.textSecondary} />
              </Action>
            )}
          </View>
          <Action hitSlop={10} onPress={() => router.dismissTo('/search')}>
            <Text style={styles.label}>Cancel</Text>
          </Action>
        </View>
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {search.data?.filters.map(({ key, label }) => {
            const selected = key === filter;
            return (
              <Action
                key={key}
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                hitSlop={6}
                style={[styles.chip, selected && styles.selected]}
                onPress={() => setFilter(selected ? 'all' : key)}
              >
                <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
              </Action>
            );
          })}
        </ScrollView>
      </SafeAreaView>
      <FlatList
        key={JSON.stringify([query, filter])}
        data={data?.results}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListHeaderComponent={data && <SearchHighlights data={data} />}
        ListEmptyComponent={renderEmpty()}
        renderItem={({ item }) => <CatalogRow item={item} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211E21' },
  bar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
    paddingVertical: 8, gap: 14,
  },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10,
    borderRadius: 9, borderCurve: 'continuous', backgroundColor: '#373438',
  },
  input: { flex: 1, minHeight: 32, padding: 0, color: colors.textPrimary, fontSize: 16 },
  label: { color: colors.textPrimary, fontSize: 13, lineHeight: 18, letterSpacing: -0.2 },
  filters: { paddingHorizontal: 16, paddingVertical: 8, minHeight: 48, gap: 8 },
  chip: { justifyContent: 'center', borderRadius: 24, paddingHorizontal: 16, backgroundColor: '#403E41' },
  selected: { backgroundColor: colors.accent },
  selectedLabel: { color: colors.background },
  list: { paddingTop: 8, paddingBottom: 110 },
  message: { padding: 24, alignItems: 'center', textAlign: 'center' },
  retry: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
