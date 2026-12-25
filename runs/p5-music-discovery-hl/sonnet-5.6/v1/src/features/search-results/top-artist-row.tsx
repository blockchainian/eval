import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export function TopArtistRow({ artist }: { artist: TopArtistSummary }) {
  return (
    <View style={styles.container}>
      <SearchResultRow
        artwork={<Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} />}
        title={artist.name}
        titleBadge={
          artist.verified && (
            <View accessible accessibilityLabel="Verified artist">
              <SymbolView name="checkmark.seal.fill" size={16} tintColor={colors.verifiedBlue} />
            </View>
          )
        }
        subtitle={artist.subtitle}
        onPress={() => router.push(`/search/artist/${artist.slug}`)}
      >
        <FollowButton
          artistSlug={artist.slug}
          artistName={artist.name}
          isFollowing={artist.isFollowing}
        />
      </SearchResultRow>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
});
