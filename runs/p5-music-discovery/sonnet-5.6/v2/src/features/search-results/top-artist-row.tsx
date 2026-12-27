import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { FollowButton } from '@/components/follow-button';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
}

export function TopArtistRow({ artist }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <PressableFeedback
        testID="top-artist-row"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}${artist.verified ? ', verified' : ''}`}
        onPress={() => {
          router.push({
            pathname: '/search/artist/[slug]',
            params: { slug: artist.slug },
          });
        }}
        style={styles.artistLink}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} />
        <View style={styles.artistText}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                size={13}
                tintColor={colors.verifiedBlue}
              />
            ) : null}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </PressableFeedback>
      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  artistText: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 16,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
