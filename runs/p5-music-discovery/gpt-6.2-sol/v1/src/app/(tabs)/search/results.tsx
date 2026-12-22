import { router, useLocalSearchParams } from 'expo-router';
import SearchResults from '@/screens/search-results';

export default function ResultsRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  return <SearchResults key={q} initialQuery={q ?? ''} onCancel={() => router.dismissTo('/search')}
    onArtist={(slug) => router.push({ pathname: '/search/artist/[slug]', params: { slug } })} />;
}
