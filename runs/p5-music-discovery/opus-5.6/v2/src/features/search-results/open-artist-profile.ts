import { router } from 'expo-router';

export function openArtistProfile(artistSlug: string) {
  router.push({
    pathname: '/search/artist/[slug]',
    params: { slug: artistSlug },
  });
}
