import { useLocalSearchParams } from 'expo-router';
import { ArtistProfileScreen } from '@/features/artist/artist-profile-screen';

export default function ArtistProfileRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const artistSlug = typeof slug === 'string' && slug.length > 0 ? slug : 'laufey';

  return <ArtistProfileScreen artistSlug={artistSlug} />;
}
