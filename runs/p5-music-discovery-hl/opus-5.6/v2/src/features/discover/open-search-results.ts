import { router } from 'expo-router';

export function openSearchResults(query: string): void {
  router.push({ pathname: '/search/results', params: { q: query } });
}
