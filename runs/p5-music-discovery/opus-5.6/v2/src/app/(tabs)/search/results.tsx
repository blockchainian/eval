import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  // A deep link with a new query starts a fresh search.
  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
