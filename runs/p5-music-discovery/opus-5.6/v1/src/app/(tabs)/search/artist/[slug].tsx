import { useLocalSearchParams } from 'expo-router';
import { ArtistProfileScreen } from '@/screens/artist-profile-screen';

export default function ArtistProfileRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return <ArtistProfileScreen key={slug} artistSlug={slug} />;
}
