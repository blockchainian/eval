import { useLocalSearchParams } from 'expo-router';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  return <SearchResultsScreen initialQuery={typeof q === 'string' ? q : ''} />;
}
