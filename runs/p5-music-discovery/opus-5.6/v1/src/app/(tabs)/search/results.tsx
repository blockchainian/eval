import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/screens/search-results-screen';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  // A deep link with a new query restarts the search from that query.
  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
