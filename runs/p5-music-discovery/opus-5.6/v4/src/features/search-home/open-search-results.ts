import { router } from 'expo-router';
import { playSelectionHaptic } from '@/lib/haptics';

export function openEmptySearch() {
  playSelectionHaptic();
  router.push('/search/results');
}

export function openSearchResultsFor(query: string) {
  playSelectionHaptic();
  router.push({ pathname: '/search/results', params: { q: query } });
}
