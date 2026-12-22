import { useLocalSearchParams } from 'expo-router';
import { ArtistScreen } from '@/screens/artist-screen';

export default function ArtistRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <ArtistScreen key={slug} slug={slug} />;
}
