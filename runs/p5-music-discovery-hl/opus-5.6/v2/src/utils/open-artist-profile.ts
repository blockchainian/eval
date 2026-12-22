import { router } from 'expo-router';

export function openArtistProfile(slug: string): void {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}
