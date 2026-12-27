import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search/search-results-screen';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string | string[] }>();
  const initialQuery = Array.isArray(q) ? (q[0] ?? '') : (q ?? '');

  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
