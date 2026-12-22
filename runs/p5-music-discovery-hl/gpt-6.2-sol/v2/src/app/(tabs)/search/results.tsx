import { router, useLocalSearchParams } from 'expo-router';
import SearchResults from '@/screens/search-results';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  return (
    <SearchResults
      initialQuery={q ?? ''}
      cancel={() => router.dismissTo('/search')}
      openArtist={(slug) => router.push({ pathname: '/search/artist/[slug]', params: { slug } })}
    />
  );
}
