import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusMessage } from '@/components/ui/status-message';
import { SearchHeader } from '@/features/search/search-header';
import { SearchResultList } from '@/features/search/search-result-list';
import { useCatalogSearch, type CatalogSearchState } from '@/features/search/use-catalog-search';
import { colors } from '@/theme';

export interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const { queryText, changeQueryText, filters, activeFilter, toggleFilter, searchState } =
    useCatalogSearch(initialQuery);

  return (
    <View style={styles.screen}>
      <SearchHeader
        queryText={queryText}
        onChangeQueryText={changeQueryText}
        shouldAutoFocus={initialQuery.trim() === ''}
        filters={filters}
        activeFilter={activeFilter}
        onToggleFilter={toggleFilter}
      />

      <SearchContent searchState={searchState} />
    </View>
  );
}

function SearchContent({ searchState }: { searchState: CatalogSearchState }) {
  switch (searchState.status) {
    case 'idle':
      return (
        <StatusMessage
          title="Search for music"
          description="Find songs, artists, albums, playlists and profiles."
        />
      );

    case 'loading':
      return (
        <ActivityIndicator
          accessibilityLabel="Loading search results"
          color={colors.accent}
          style={styles.loading}
        />
      );

    case 'error':
      return (
        <StatusMessage
          title="Unable to load search results."
          onRetry={searchState.retrySearch}
        />
      );

    case 'success': {
      const { search } = searchState;

      return <SearchResultList key={`${search.query}:${search.activeFilter}`} search={search} />;
    }
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    marginTop: 64,
  },
});
