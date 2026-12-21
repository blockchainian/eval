import { useLocalSearchParams } from 'expo-router';
import { ArtistProfileScreen } from '@/screens/artist-profile-screen';

export default function ArtistProfileRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string | string[] }>();
  const resolvedSlug = Array.isArray(slug)
    ? (slug[0] ?? 'laufey')
    : (slug ?? 'laufey');

  return <ArtistProfileScreen slug={resolvedSlug} />;
}
