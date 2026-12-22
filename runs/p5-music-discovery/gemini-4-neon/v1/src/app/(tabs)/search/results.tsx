import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/screens/search-results-screen';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  return <SearchResultsScreen key={initialQuery} initialQuery={initialQuery} />;
}
