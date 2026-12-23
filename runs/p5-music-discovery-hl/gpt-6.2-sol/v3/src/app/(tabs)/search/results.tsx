import { router, useLocalSearchParams } from 'expo-router';
import { SearchResults } from '@/screens/search-results';

export default function SearchResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  return (
    <SearchResults
      key={initialQuery}
      initialQuery={initialQuery}
      cancelSearch={() => router.dismissTo('/search')}
      openArtist={(slug) => router.push({ pathname: '/search/artist/[slug]', params: { slug } })}
    />
  );
}
