import { router, useLocalSearchParams } from 'expo-router';
import { ArtistProfile } from '@/screens/artist-profile';

export default function ArtistProfileRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return (
    <ArtistProfile
      key={slug}
      slug={slug}
      goBack={() => {
        if (router.canDismiss()) {
          router.dismiss();
        } else {
          router.replace('/search');
        }
      }}
    />
  );
}
