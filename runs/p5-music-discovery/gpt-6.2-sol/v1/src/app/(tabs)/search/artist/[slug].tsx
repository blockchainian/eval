import { router, useLocalSearchParams } from 'expo-router';
import ArtistProfile from '@/screens/artist-profile';

export default function ArtistRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <ArtistProfile key={slug} slug={slug} onBack={() => {
    if (router.canDismiss()) {
      router.dismiss();
    } else {
      router.replace('/search');
    }
  }} />;
}
