import { router } from 'expo-router';
import SearchHome from '@/screens/search-home';

export default function SearchHomeRoute() {
  return <SearchHome openSearch={(q) => router.push({ pathname: '/search/results', params: q ? { q } : {} })} />;
}
