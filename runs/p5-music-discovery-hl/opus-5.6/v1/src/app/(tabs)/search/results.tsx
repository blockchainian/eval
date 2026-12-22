import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

export default function SearchResultsRoute() {
  const { q: initialQuery = '' } = useLocalSearchParams<{ q?: string }>();

  // The key restarts the screen when a deep link changes the query in place.
  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
