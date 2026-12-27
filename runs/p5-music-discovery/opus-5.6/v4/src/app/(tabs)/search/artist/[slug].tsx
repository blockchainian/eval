import { useLocalSearchParams } from 'expo-router';
import { ArtistProfileScreen } from '@/features/artist/artist-profile-screen';

export default function ArtistProfileRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return <ArtistProfileScreen key={slug} slug={slug} />;
}
