import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  // Remount when a deep link opens this route again with another query.
  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
