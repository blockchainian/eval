import { useLocalSearchParams } from 'expo-router';
import { ArtistProfileScreen } from '@/features/artist-profile/artist-profile-screen';

export default function ArtistProfileRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string | string[] }>();
  const artistSlug = Array.isArray(slug)
    ? (slug[0] ?? 'laufey')
    : (slug ?? 'laufey');

  return <ArtistProfileScreen artistSlug={artistSlug} />;
}
