import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/screens/search-results-screen';

export default function SearchResultsRoute() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();

  // A new query from a link starts a fresh search instead of keeping typed text.
  return <SearchResultsScreen key={q} initialQuery={q} />;
}
