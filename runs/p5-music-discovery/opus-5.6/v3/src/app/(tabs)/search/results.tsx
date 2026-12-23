import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

export default function SearchResultsRoute() {
  const { q: initialQuery = '' } = useLocalSearchParams<{ q?: string }>();

  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
