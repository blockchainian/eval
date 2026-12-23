import { router } from 'expo-router';
import { SearchHome } from '@/screens/search-home';

export default function SearchHomeRoute() {
  return (
    <SearchHome
      openSearch={(query) => router.push({ pathname: '/search/results', params: query ? { q: query } : {} })}
    />
  );
}
