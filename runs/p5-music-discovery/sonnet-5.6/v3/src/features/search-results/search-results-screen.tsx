import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { PillButton } from '@/components/ui/pill-button';
import { SearchResultList } from '@/features/search-results/search-result-list';
import { searchCatalog } from '@/lib/api/client';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

export function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  // A new deep-link query starts a fresh search.
  return <SearchResultsView key={initialQuery} initialQuery={initialQuery} />;
}

function SearchResultsView({ initialQuery }: { initialQuery: string }) {
  const insets = useSafeAreaInsets();
  const [queryText, setQueryText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  const searchQuery = useQuery({
    queryKey: ['search', queryText, activeFilter],
    queryFn: () => searchCatalog(queryText, activeFilter),
    placeholderData: keepPreviousData,
  });

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {/* Search field */}
        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <TextInput
              accessibilityLabel="Search"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus={initialQuery === ''}
              keyboardAppearance="dark"
              onChangeText={setQueryText}
              returnKeyType="search"
              selectionColor={colors.accent}
              style={styles.searchInput}
              value={queryText}
            />
            {queryText ? (
              <FeedbackPressable
                accessibilityLabel="Clear search"
                onPress={() => setQueryText('')}
                style={styles.clearButton}
              >
                <SymbolView
                  name="xmark"
                  tintColor={colors.textSecondary}
                  size={16}
                />
              </FeedbackPressable>
            ) : null}
          </View>

          <FeedbackPressable
            accessibilityLabel="Cancel"
            hitSlop={8}
            onPress={() => router.dismissTo('/search')}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelLabel}>Cancel</Text>
          </FeedbackPressable>
        </View>

        {/* Filter chips */}
        <ScrollView
          horizontal
          contentContainerStyle={styles.filterRow}
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
        >
          {searchQuery.data?.filters.map((filter) => (
            <PillButton
              key={filter.key}
              label={filter.label}
              selected={filter.key === activeFilter}
              testID={`filter-${filter.key}`}
              onPress={() =>
                setActiveFilter(
                  filter.key === activeFilter ? 'all' : filter.key,
                )
              }
            />
          ))}
        </ScrollView>
      </View>

      {searchQuery.isError ? (
        <View style={styles.message}>
          <Text style={styles.messageText}>
            Couldn’t load search results.
          </Text>
          <PillButton
            label="Try again"
            onPress={() => void searchQuery.refetch()}
          />
        </View>
      ) : searchQuery.data ? (
        <SearchResultList
          searchResponse={searchQuery.data}
          isStale={searchQuery.isPlaceholderData}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingBottom: 8,
    gap: spacing.lg,
    backgroundColor: '#211E21',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: 14,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: '#373438',
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
    color: colors.textPrimary,
    fontSize: 16,
  },
  clearButton: {
    width: 36,
    height: 44,
    marginVertical: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  filterRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  message: {
    alignItems: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  messageText: {
    color: colors.textSecondary,
    fontSize: 15,
  },
});
