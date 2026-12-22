import { router } from 'expo-router';
import SearchHome from '@/screens/search-home';

export default function SearchRoute() {
  return <SearchHome onSearch={(q) => router.push({ pathname: '/search/results', params: q === undefined ? {} : { q } })} />;
}
