import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search/search-results-screen';

export default function SearchResultsRoute() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();

  return <SearchResultsScreen key={q} initialQuery={q} />;
}
