import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

export default function SearchResultsRoute() {
  const { q: initialQuery = '' } = useLocalSearchParams<{ q?: string }>();

  // Keyed so a deep link to another query restarts the search.
  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
